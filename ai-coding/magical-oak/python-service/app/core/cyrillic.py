"""@file Serbian Latin-to-Cyrillic transliteration.

Converts Serbian Latin script to Cyrillic, handling digraphs (lj→љ, nj→њ, dž→џ).
"""

from typing import List, Dict

_LAT_TO_CYR: Dict[str, str] = {
    "a": "а", "b": "б", "v": "в", "g": "г", "d": "д", "đ": "ђ", "e": "е",
    "ž": "ж", "z": "з", "i": "и", "j": "ј", "k": "к", "l": "л", "lj": "љ",
    "m": "м", "n": "н", "nj": "њ", "o": "о", "p": "п", "r": "р", "s": "с",
    "t": "т", "ć": "ћ", "u": "у", "f": "ф", "h": "х", "c": "ц", "č": "ч",
    "dž": "џ", "š": "ш",
    "A": "А", "B": "Б", "V": "В", "G": "Г", "D": "Д", "Đ": "Ђ", "E": "Е",
    "Ž": "Ж", "Z": "З", "I": "И", "J": "Ј", "K": "К", "L": "Л", "Lj": "Љ",
    "M": "М", "N": "Н", "Nj": "Њ", "O": "О", "P": "П", "R": "Р", "S": "С",
    "T": "Т", "Ć": "Ћ", "U": "У", "F": "Ф", "H": "Х", "C": "Ц", "Č": "Ч",
    "Dž": "Џ", "Š": "Ш",
}

_LAT_DIGRAPHS: List[str] = ["Dž", "dž", "Lj", "lj", "Nj", "nj"]


def lat_to_cyr(text: str) -> str:
    """@brief Convert Serbian Latin text to Cyrillic.

    @param text Latin text to convert
    @returns Cyrillic text with digraphs properly handled
    """
    result = []
    i = 0
    while i < len(text):
        matched = False
        for dg in _LAT_DIGRAPHS:
            if text[i:i+len(dg)] == dg:
                result.append(_LAT_TO_CYR[dg])
                i += len(dg)
                matched = True
                break
        if not matched:
            ch = text[i]
            result.append(_LAT_TO_CYR.get(ch, ch))
            i += 1
    return "".join(result)
