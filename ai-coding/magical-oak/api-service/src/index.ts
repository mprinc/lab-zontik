import { serve } from "@hono/node-server";
import { createNodeWebSocket } from "@hono/node-ws";
import { swaggerUI } from "@hono/swagger-ui";
import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import OpenAI from "openai";
import WebSocket from "ws";

const config = {
  port: Number(process.env.PORT ?? 8101),
  pythonWsUrl: process.env.PY_WS_URL ?? "ws://localhost:8102/ws/transcribe",
  openAiKey: process.env.OPENAI_API_KEY ?? "",
  openAiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
};

const openai = config.openAiKey ? new OpenAI({ apiKey: config.openAiKey }) : null;

const app = new OpenAPIHono();
const { injectWebSocket, upgradeWebSocket } = createNodeWebSocket({ app });

const TranslateRequestSchema = z.object({
  text: z.string().min(1),
  sourceLang: z.string().min(2),
  targetLang: z.string().min(2),
  mode: z.enum(["translate", "simplify", "summarize"]).default("translate"),
});

const TranslateResponseSchema = z.object({
  text: z.string(),
  translatedText: z.string().nullable(),
  model: z.string().nullable(),
});

const SessionCreateSchema = z.object({
  streamId: z.string().min(1),
  sourceLang: z.string().min(2),
  targetLang: z.string().min(2),
  diarization: z.boolean().default(false),
  autoTranslate: z.boolean().default(true),
  sampleRate: z.number().int().default(16000),
});

const SessionResponseSchema = z.object({
  id: z.string(),
  streamId: z.string(),
  wsUrl: z.string(),
});

const SessionStatusSchema = z.object({
  id: z.string(),
  streamId: z.string(),
  connected: z.boolean(),
  clients: z.number(),
});

const AudioChunkSchema = z.object({
  audioBase64: z.string().min(1),
});

type SessionConfig = z.infer<typeof SessionCreateSchema>;

type StreamEvent = {
  type: "transcript";
  streamId: string;
  text: string;
  translation: string | null;
  speaker: string | null;
  isFinal: boolean;
  startMs: number | null;
  endMs: number | null;
  ts: number;
};

type ClientSocket = { send: (data: string) => void; close: () => void };

type Session = {
  id: string;
  config: SessionConfig;
  pythonWs: WebSocket | null;
  clients: Set<ClientSocket>;
};

const sessions = new Map<string, Session>();

const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

async function translateText(
  text: string,
  sourceLang: string,
  targetLang: string,
  mode: "translate" | "simplify" | "summarize"
) {
  if (!openai) {
    return null;
  }
  const systemPrompt =
    mode === "translate"
      ? `Translate from ${sourceLang} to ${targetLang}. Return only the translation.`
      : mode === "simplify"
      ? `Simplify the text in ${targetLang}. Keep meaning, make it shorter.`
      : `Summarize the text in ${targetLang}. Keep key meaning.`;

  const completion = await openai.chat.completions.create({
    model: config.openAiModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: text },
    ],
    temperature: 0.2,
  });

  return completion.choices[0]?.message?.content?.trim() ?? null;
}

function broadcast(session: Session, event: StreamEvent) {
  const payload = JSON.stringify(event);
  for (const client of session.clients) {
    client.send(payload);
  }
}

async function connectPython(session: Session) {
  const ws = new WebSocket(config.pythonWsUrl);
  session.pythonWs = ws;

  ws.on("open", () => {
    ws.send(
      JSON.stringify({
        type: "start",
        streamId: session.config.streamId,
        sourceLang: session.config.sourceLang,
        sampleRate: session.config.sampleRate,
        diarization: session.config.diarization,
      })
    );
  });

  ws.on("message", async (data) => {
    const raw = data.toString();
    let message: any;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }
    if (message.type !== "transcript") {
      return;
    }
    const translation = session.config.autoTranslate
      ? await translateText(
          message.text,
          session.config.sourceLang,
          session.config.targetLang,
          "translate"
        )
      : null;

    broadcast(session, {
      type: "transcript",
      streamId: session.config.streamId,
      text: message.text,
      translation,
      speaker: message.speaker ?? null,
      isFinal: Boolean(message.isFinal),
      startMs: typeof message.startMs === "number" ? message.startMs : null,
      endMs: typeof message.endMs === "number" ? message.endMs : null,
      ts: Date.now(),
    });
  });

  ws.on("close", () => {
    session.pythonWs = null;
  });
}

const translateRoute = createRoute({
  method: "post",
  path: "/translate",
  request: { body: { content: { "application/json": { schema: TranslateRequestSchema } } } },
  responses: {
    200: {
      description: "Translation result",
      content: { "application/json": { schema: TranslateResponseSchema } },
    },
  },
});

app.openapi(translateRoute, async (c) => {
  const body = c.req.valid("json");
  const translatedText = await translateText(
    body.text,
    body.sourceLang,
    body.targetLang,
    body.mode
  );
  return c.json({
    text: body.text,
    translatedText,
    model: openai ? config.openAiModel : null,
  });
});

const createSessionRoute = createRoute({
  method: "post",
  path: "/sessions",
  request: { body: { content: { "application/json": { schema: SessionCreateSchema } } } },
  responses: {
    200: {
      description: "Session created",
      content: { "application/json": { schema: SessionResponseSchema } },
    },
  },
});

app.openapi(createSessionRoute, async (c) => {
  const body = c.req.valid("json");
  const id = createId();
  const session: Session = {
    id,
    config: body,
    pythonWs: null,
    clients: new Set(),
  };
  sessions.set(id, session);
  await connectPython(session);

  return c.json({
    id,
    streamId: body.streamId,
    wsUrl: `/ws/sessions/${id}`,
  });
});

const sessionStatusRoute = createRoute({
  method: "get",
  path: "/sessions/{id}",
  request: { params: z.object({ id: z.string() }) },
  responses: {
    200: {
      description: "Session status",
      content: { "application/json": { schema: SessionStatusSchema } },
    },
    404: { description: "Not found" },
  },
});

app.openapi(sessionStatusRoute, (c) => {
  const { id } = c.req.valid("param");
  const session = sessions.get(id);
  if (!session) {
    return c.notFound();
  }
  return c.json({
    id: session.id,
    streamId: session.config.streamId,
    connected: session.pythonWs !== null,
    clients: session.clients.size,
  });
});

const audioRoute = createRoute({
  method: "post",
  path: "/sessions/{id}/audio",
  request: {
    params: z.object({ id: z.string() }),
    body: { content: { "application/json": { schema: AudioChunkSchema } } },
  },
  responses: {
    200: { description: "Audio accepted" },
    404: { description: "Not found" },
    409: { description: "Session not connected" },
  },
});

app.openapi(audioRoute, async (c) => {
  const { id } = c.req.valid("param");
  const body = c.req.valid("json");
  const session = sessions.get(id);
  if (!session) {
    return c.notFound();
  }
  if (!session.pythonWs) {
    return c.json({ error: "Python service not connected" }, 409);
  }
  session.pythonWs.send(
    JSON.stringify({ type: "audio", audioBase64: body.audioBase64 })
  );
  return c.json({ status: "queued" });
});

app.get(
  "/ws/sessions/:id",
  upgradeWebSocket((c) => {
    const session = sessions.get(c.req.param("id"));
    if (!session) {
      return {
        onOpen: (_, ws) => ws.close(),
      };
    }
    return {
      onOpen: (_event, ws) => {
        session.clients.add(ws as ClientSocket);
      },
      onClose: (_event, ws) => {
        session.clients.delete(ws as ClientSocket);
      },
    };
  })
);

app.get("/docs", swaggerUI({ url: "/openapi" }));

app.doc("/openapi", {
  openapi: "3.0.0",
  info: {
    title: "Magical Oak API",
    version: "0.1.0",
  },
});

app.get("/health", (c) => c.json({ status: "ok" }));

const server = serve({ fetch: app.fetch, port: config.port });
injectWebSocket(server);

console.log(`Magical Oak API listening on :${config.port}`);
