"""Individually composed type, action and navigation studies, without templates.

Each line represents a single decision about all the components together.
The triples are paper, ink and accent. No fitting or file I/O on import.
"""
_FIELDS = ("tone medium bg ink accent align heading weight body button icon label "
           "height radius nav display inset bar active tabSize").split()
_NUMERIC = frozenset("heading weight body label height radius inset tabSize".split())

# Sunlit details, open horizons, evening silhouettes and photographic journals.
_PHOTO = """
day photo #F5F8F6 #102E2C #12685E left 30 820 15 solid leading 18 58 18 bottom both 0 plain line 12
night photo #111C20 #F4FAF8 #B7F6E2 center 28 700 16 outline none 16 58 29 bottom text 0 line line 14
dusk photo #FFF6EC #36251D #A8441A center 32 720 15 ink none 17 54 27 top text 11 plain pill 14
day photo #FBFCF8 #142F33 #006474 left 27 810 16 solid trailing 17 56 15 bottom both 0 plain block 12
studio photo #FFFDF8 #111D42 #1D39BC left 44 900 16 outline trailing 16 52 5 bottom text 16 inverse line 13
night photo #0D1929 #FCF6E9 #E8BB71 left 38 850 16 solid leading 18 58 17 bottom both 0 plain line 13
dusk photo #FDF4E7 #442D23 #A53A1C right 35 780 15 tint trailing 16 52 12 top text 0 line line 14
diffuse photo #FFFFFF #202021 #38506C left 31 790 15 ink leading 16 52 26 bottom icons 0 line line 12
studio photo #19151A #FDF0E6 #F3A0AE center 47 650 17 outline trailing 17 60 6 bottom text 20 island pill 14
diffuse photo #F7F5F2 #2F343D #774960 right 28 710 15 solid none 16 50 4 top both 10 plain line 12
ink photo #252523 #FEFCF4 #E6D2AB left 51 880 16 tint leading 17 56 3 bottom icons 17 inverse block 12
"""

# Poster ink, folded maps, book covers and proof sheets.
_PRINT = """
ink print #FFF4D9 #162850 #B13416 left 56 900 16 solid leading 18 56 5 bottom text 15 inverse line 13
ink print #F8F4E9 #24221E #215CA1 left 39 820 15 outline trailing 16 50 0 top text 0 line block 13
day print #FFFBED #103B34 #15705B center 34 760 17 ink none 17 60 30 top text 20 plain pill 14
night print #101B44 #FFF4D5 #F9AD68 right 49 900 15 solid trailing 18 58 0 bottom both 0 line block 12
studio print #F8EDE9 #321935 #802957 center 43 860 16 tint none 15 50 7 bottom text 12 island block 14
dusk print #451E26 #FFF0DD #FFB691 left 32 680 18 outline leading 16 54 27 top text 15 plain line 15
diffuse print #F0F3F6 #212933 #3347AC left 29 730 14 ink trailing 16 48 4 bottom both 0 plain line 13
day print #F4F9FB #172A39 #A63033 right 41 880 16 solid leading 16 54 0 bottom text 0 inverse block 14
ink print #F8F6F0 #181817 #4C4C48 center 52 610 17 outline none 17 52 1 top text 19 line line 15
dusk print #FFEAD5 #512312 #963112 left 37 840 16 ink leading 18 62 14 bottom icons 21 island pill 12
ink print #1E2025 #F1F2E9 #CBDB89 left 46 890 15 solid none 17 50 2 bottom text 10 plain line 14
"""

# Clay, fine grain, lacquer, embroidery and paper.
_CRAFT = """
diffuse craft #F8F2EA #352C26 #804527 center 28 680 16 solid none 16 54 27 top text 13 plain pill 14
day craft #F6F7EE #233C30 #2F6547 left 32 760 15 tint leading 17 56 17 bottom both 0 plain line 12
studio craft #38261E #FFF4E3 #E9B778 right 36 700 16 outline trailing 16 58 20 bottom icons 12 line line 13
dusk craft #F8EBE5 #492529 #973F42 left 38 790 16 ink none 17 58 29 bottom text 19 island pill 13
diffuse craft #FAF8F3 #223543 #2B5773 center 30 630 17 outline leading 16 52 4 top both 0 line block 12
night craft #142B2B #F2EBDD #EBC988 left 42 770 15 solid trailing 18 60 19 bottom both 14 island line 12
ink craft #F4EFDF #28241D #9A321E left 35 820 16 solid leading 17 52 3 bottom text 0 inverse line 14
studio craft #F3EFE9 #322D39 #704171 center 31 710 16 ink trailing 16 54 16 top text 18 plain line 14
day craft #EAF5F1 #133C3A #006760 right 34 760 15 tint none 16 50 25 bottom text 8 line pill 13
dusk craft #652F24 #FFF1D8 #FFD08E center 45 820 18 solid none 18 62 31 bottom icons 16 plain block 12
diffuse craft #F9F6F6 #38313A #793456 left 27 690 15 outline trailing 15 48 9 bottom both 21 island pill 12
"""

# Studio objects, miniatures and dimensional surfaces.
_MODELS = """
studio 3d #E9EFF3 #132838 #005DA1 left 33 830 16 solid trailing 17 56 14 top text 18 plain block 13
night 3d #171B26 #F1F5FF #A6BCFF center 48 840 16 solid leading 18 62 31 bottom icons 18 island pill 13
day 3d #ECF8F6 #0B3436 #006859 left 36 800 15 ink none 18 58 21 bottom both 0 plain block 12
diffuse 3d #F3F0F8 #352441 #6D42A2 center 30 730 16 tint leading 16 54 17 bottom text 12 inverse pill 14
studio 3d #131516 #F5F4ED #F0BF66 right 52 780 17 outline none 16 56 7 top text 0 line line 14
dusk 3d #F8EDE5 #431F13 #A43D19 left 31 750 16 solid leading 16 56 28 bottom both 17 island line 13
studio 3d #F3F6FA #1D2942 #2547BA center 41 900 16 ink trailing 17 58 11 bottom icons 0 line block 12
night 3d #142621 #F4F8EF #BFE682 left 43 830 15 solid none 18 60 10 bottom text 14 inverse line 15
diffuse 3d #F8F4F3 #31242C #894157 right 29 720 14 outline leading 16 48 24 top both 7 plain pill 12
day 3d #EAF2FA #112A44 #2A5B92 left 39 870 16 solid trailing 17 54 7 bottom text 0 line line 13
ink 3d #24282C #FFF9EF #C4D9E3 center 35 670 15 tint trailing 16 52 15 bottom icons 22 island block 13
"""

# Washes, line drawing, scientific plates and illustrated field notes.
_DRAWING = """
ink drawing #FBF8EE #222C37 #38596A center 31 660 16 outline none 16 52 2 bottom text 8 plain line 14
day drawing #F8FAF2 #163623 #3E6B2E left 36 790 15 solid leading 17 58 18 top both 0 line line 13
diffuse drawing #F6F4FC #262340 #604AA3 center 34 700 17 tint trailing 17 60 30 bottom text 20 island pill 14
night drawing #121D32 #EEF2F9 #ADCEFF left 28 690 16 outline trailing 16 50 25 bottom icons 15 plain line 12
dusk drawing #FAEEDD #47241E #904027 right 38 730 16 solid none 17 56 6 bottom both 0 plain block 12
ink drawing #F5F5F1 #252628 #972E31 left 29 860 15 ink leading 15 50 1 top text 0 line line 13
dusk drawing #31203B #FFF3DC #FEC88C center 44 820 17 solid trailing 18 60 19 bottom text 13 inverse pill 14
day drawing #EFF8FC #17304A #156184 left 40 800 16 tint leading 16 54 14 bottom both 16 island pill 12
studio drawing #222F36 #F8F6EB #9EDFD7 right 33 620 16 outline none 16 54 4 top text 11 plain block 14
diffuse drawing #FFF9F6 #3E2729 #9C3D4F left 27 740 15 ink none 16 48 24 bottom icons 0 line line 13
"""

# Instruments, charts and precise work surfaces.
_DATA = """
night data #111820 #F0F4FB #72D6CB left 54 830 15 solid trailing 17 56 10 bottom both 0 line line 12
day data #F3F9F8 #12322F #096662 left 58 850 16 ink none 18 60 24 top text 0 plain block 14
studio data #EFF2F8 #18293B #284FA7 right 46 770 15 outline leading 16 50 5 bottom text 14 inverse line 13
night data #19191C #F8F5F1 #F6C374 center 55 740 17 solid none 17 62 31 top text 10 line line 15
ink data #FBF9F3 #1B2227 #A73523 left 42 900 14 ink trailing 15 48 0 bottom text 0 line block 13
diffuse data #F3F5F7 #25313A #365E76 left 26 720 15 tint leading 16 52 12 bottom both 11 island pill 12
dusk data #281B25 #FFF5ED #FFA982 right 50 800 16 solid leading 17 54 8 bottom icons 0 plain line 12
studio data #121921 #F4F7FE #A5BEFF left 48 860 16 outline trailing 17 58 16 bottom text 18 island line 14
day data #F7F7F2 #253129 #3B633B center 37 690 16 solid none 16 54 27 top both 12 plain pill 12
ink data #F4F4F2 #202125 #2C4485 right 53 890 15 ink leading 16 52 3 bottom text 17 inverse block 14
"""


def rows() -> list[dict]:
    """Return fresh mappings in source order; these are authored examples, not votes."""
    return [
        {key:int(token) if key in _NUMERIC else token
         for key,token in zip(_FIELDS,line.split(),strict=True)}
        for group in (_PHOTO,_PRINT,_CRAFT,_MODELS,_DRAWING,_DATA)
        for line in group.strip().splitlines()
    ]
