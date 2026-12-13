"""Tests for viewer utility functions: _lat_to_cyr, _make_id."""

from app.core.cyrillic import lat_to_cyr as _lat_to_cyr
from app.core.config import make_id as _make_id


class TestLatToCyr:
    def test_simple_letters(self):
        assert _lat_to_cyr("abc") == "абц"

    def test_digraph_lj(self):
        assert _lat_to_cyr("ljubav") == "љубав"

    def test_digraph_nj(self):
        assert _lat_to_cyr("knjiga") == "књига"

    def test_digraph_dz(self):
        assert _lat_to_cyr("džep") == "џеп"

    def test_uppercase_digraph(self):
        assert _lat_to_cyr("Ljubljana") == "Љубљана"

    def test_mixed_case(self):
        assert _lat_to_cyr("Beograd") == "Београд"

    def test_special_chars_preserved(self):
        assert _lat_to_cyr("hello, world!") == "хелло, wорлд!"

    def test_numbers_preserved(self):
        assert _lat_to_cyr("test123") == "тест123"

    def test_empty_string(self):
        assert _lat_to_cyr("") == ""

    def test_serbian_sentence(self):
        result = _lat_to_cyr("Dobro jutro svima")
        assert result == "Добро јутро свима"

    def test_chars_not_in_map_preserved(self):
        assert _lat_to_cyr("@#$") == "@#$"


class TestMakeId:
    def test_deterministic(self):
        id1 = _make_id("test.mp3", "large-v3")
        id2 = _make_id("test.mp3", "large-v3")
        assert id1 == id2

    def test_length_12(self):
        result = _make_id("test.mp3", "large-v3")
        assert len(result) == 12

    def test_different_paths_different_ids(self):
        id1 = _make_id("a.mp3", "large-v3")
        id2 = _make_id("b.mp3", "large-v3")
        assert id1 != id2

    def test_different_models_different_ids(self):
        id1 = _make_id("test.mp3", "small")
        id2 = _make_id("test.mp3", "large-v3")
        assert id1 != id2

    def test_empty_model_same_as_no_model(self):
        id1 = _make_id("test.mp3", "")
        id2 = _make_id("test.mp3")
        assert id1 == id2  # both hash without model suffix

    def test_hex_chars_only(self):
        result = _make_id("test.mp3", "model")
        assert all(c in "0123456789abcdef" for c in result)
