"""أهل البيت والعراق: about 90 s, charcoal look, colour photos.

One board: a map of Iraq in the middle (K=150000, so Karbala, Najaf and Kufa each get room), the cold
open out in the western desert, the shrine photos hung beside their cities and tied to them with
string, today's cards in the southern desert. Every time comes from the voiceover (doc.L, doc.E,
doc.W on the spoken Arabic), so the final voice re-times the film by itself.
"""
from engine import (WHITE, BigText, Card, Counter, Film, GeoMap, PenMark, Print, RegionFill, Route, Stamp,
                    StringLine, XMarker)

GOLD = (222, 180, 92)
DEEP = (150, 112, 40)
CREAM = (244, 238, 224)
INK = (34, 30, 26)
RED = (178, 34, 28)
K = 150000
LBL = dict(size=2.4, label_size=210)
CARD = dict(accent=GOLD, rgb=(246, 241, 230), text_rgb=INK, title_size=300, body_size=170)


def build_film(doc):
    L, E, W = doc.L, doc.E, doc.W
    film = Film(doc.duration, fps=30, look="charcoal")
    cam, foc, cue = film.cam, film.focus, film.cue

    iq = film.add(GeoMap(doc.map("iraq"), K, look="explainer"))
    P = {n: iq.place(n) for n in ("كربلاء", "النجف", "الكوفة", "بغداد", "سامراء", "البصرة", "الموصل")}
    kar, naj, kuf, bag, sam, bas, mos = (P[n] for n in ("كربلاء", "النجف", "الكوفة", "بغداد", "سامراء", "البصرة", "الموصل"))

    # ============================================================ COLD OPEN (1-4): the western desert
    AX = -6300
    crowd = film.add(Print("C04", AX, -200, 2800, rot=-1.0, t_in=L(1) - 0.2, pin=False, label="كربلاء", label_t=W(1, "كربلاء") + 0.1))
    film.add(BigText("كربلاء", AX, -2150, 600, W(1, "كربلاء"), rgb=CREAM, grunge=False, type_on=0.0, hit=0.5))
    film.add(BigText("٢٠ صفر", AX, -1500, 280, W(1, "صفر") - 0.1, rgb=GOLD, grunge=False, shadow=True))

    film.add(RegionFill(iq, ["Iraq"], (70, 58, 40), L(2) - 0.2, alpha=0.55))
    film.add(XMarker(*kar, "كربلاء", t_in=L(2) + 0.1, side="right", **LBL))
    film.add(XMarker(*bas, "البصرة", t_in=L(2) + 0.3, side="right", **LBL))
    film.add(Route(bas, kar, t_in=W(2, "يمشون") - 0.2, dur=1.8, bend=-0.12, width=60, rgb=GOLD))
    walk = film.add(Print("C05", 8900, 9500, 2600, rot=1.4, t_in=W(2, "مئات") - 0.3, pin=False))
    film.add(StringLine(bas, (8900, 8300), t_in=W(2, "مئات") - 0.1, dur=0.6, sag=0.03, width=16))

    sea = film.add(Print("C16", AX, 3700, 2700, rot=0.8, t_in=L(3) - 0.1, pin=False))
    film.add(Counter(AX, 6250, 640, 20000000, W(3, "عشرين") - 0.2, dur=1.3, prefix="+", caption="بحسب تقديرات العتبات", rgb=GOLD))

    title_t = L(4) + 0.2
    film.add(BigText("أهل البيت والعراق", AX, -4700, 760, title_t, rgb=CREAM, grunge=False, hit=0.6))
    film.add(PenMark("underline", AX, -4380, 5200, 60, t_in=title_t + 0.4, dur=0.6, width=30, rgb=GOLD))

    film.shot(0.0, AX, -1500, 0.62, -0.6)
    film.shot(W(1, "كربلاء") + 0.5, AX, -1000, 0.55, -0.3)
    film.shot(E(1) + 0.1, AX, -800, 0.6, 0.0)
    film.shot(W(2, "يمشون") + 0.3, 2000, 3800, 0.17, 0.0, radius=12000, strength=0.2)   # pull back: Basra to Karbala
    film.shot(W(2, "مئات") + 0.4, 8000, 8000, 0.36, 0.4, radius=4000, strength=0.4)
    film.shot(E(2), 8900, 9300, 0.6, 0.8)
    film.shot(L(3) + 0.5, AX, 4300, 0.45, -0.3)
    film.shot(W(3, "عشرين") + 0.6, AX, 5600, 0.62, -0.2)
    film.shot(E(3) + 0.1, AX, 5200, 0.55, 0.0)
    film.shot(title_t + 0.4, AX, -4300, 0.48, 0.0, radius=3600, strength=0.45)
    film.shot(E(4) + 0.6, AX, -4500, 0.5, 0.2, radius=3600, strength=0.45)

    # ============================================================ ROOTS (5-9)
    film.add(Card(AX, -7900, 4600, 2300, L(5) + 0.1, title="أهل البيت",
                  lines=["بيت النبي محمد ﷺ", "علي · فاطمة · الحسن · الحسين"], **CARD))
    film.shot(L(5) + 0.6, AX, -7800, 0.62, -0.4)
    film.shot(E(5), AX, -7700, 0.66, -0.2)

    film.add(XMarker(*kuf, "الكوفة", t_in=W(6, "الكوفة") - 0.3, side="right", **LBL))
    kufa = film.add(Print("C06", 4600, 3500, 2500, rot=1.2, t_in=W(6, "الكوفة") - 0.1, pin=False, label="الكوفة · ٦٥٦م", label_t=W(6, "عاصمة")))
    film.add(StringLine(kuf, (4600 - 1100, 3500 - 700), t_in=W(6, "الكوفة"), dur=0.6, sag=0.03, width=16))
    film.shot(L(6) + 0.6, 2000, 1500, 0.3, 0.0, radius=6000, strength=0.3)       # whip down to the map's south
    film.shot(W(6, "الكوفة") + 0.4, 4300, 3300, 0.58, 0.6)
    film.shot(E(6), 4600, 3600, 0.62, 0.8)

    film.add(XMarker(*naj, "النجف", t_in=W(7, "النجف") - 0.3, side="left", **LBL))
    najaf = film.add(Print("C08", 1300, 6500, 2700, rot=-1.2, t_in=W(7, "دُفن"), pin=False, label="مرقد الإمام علي", label_t=W(7, "النجف") + 0.3))
    film.add(StringLine(kuf, naj, t_in=W(7, "دُفن") - 0.2, dur=0.5, sag=0.02, width=12))
    film.add(StringLine(naj, (1300, 6500 - 900), t_in=W(7, "دُفن") + 0.2, dur=0.6, sag=0.03, width=16))
    film.shot(W(7, "دُفن") + 0.4, 1300, 6200, 0.58, -0.4)
    film.shot(W(7, "النجف") + 0.4, 1300, 6500, 0.62, -0.6)
    film.shot(E(7) + 0.1, 1300, 6600, 0.66, -0.8)

    old = film.add(Print("C12", -2700, 900, 2300, rot=-1.6, t_in=L(8) + 0.1, pin=False, label="رسم للمرقد · نحو ١٨٥٠", label_t=W(8, "الحسين")))
    film.add(StringLine(kar, (-2700 + 1000, 900 - 600), t_in=W(8, "كربلاء") - 0.2, dur=0.5, sag=0.03, width=16))
    film.add(BigText("١٠ محرم ٦١هـ · ٦٨٠م", -2700, -500, 330, W(8, "ستمئة") - 0.1, rgb=CREAM, bar=RED, bar_h=0.92, grunge=False, shadow=False))
    film.shot(L(8) + 0.5, -2700, 300, 0.6, -0.8)
    film.shot(W(8, "الحسين") + 0.2, -2700, 700, 0.7, -1.0)
    film.shot(E(8), -2600, 900, 0.68, -0.6)

    city = film.add(Print("C03", -2700, -2250, 2300, rot=1.0, t_in=W(9, "عاشوراء") - 0.1, pin=False, label="كربلاء اليوم", label_t=W(9, "مدينة") - 0.2))
    film.add(BigText("عاشوراء", -2700, -3700, 380, W(9, "عاشوراء"), rgb=GOLD, grunge=False))
    film.shot(L(9) + 0.5, -2700, -2400, 0.62, 0.6)
    film.shot(W(9, "مدينة") + 0.3, -2700, -2200, 0.68, 0.8)

    # ============================================================ SHRINES (10-12)
    film.add(XMarker(*bag, "بغداد", t_in=L(10), side="right", **LBL))
    kad = film.add(Print("C13", 4300, -2600, 2500, rot=-1.0, t_in=L(10) + 0.2, pin=False, label="الكاظمية", label_t=W(10, "الكاظمية") - 0.1))
    film.add(StringLine(bag, (4300 - 1100, -2600 + 750), t_in=L(10) + 0.4, dur=0.6, sag=0.03, width=16))
    film.add(XMarker(*sam, "سامراء", t_in=W(11, "سامراء") - 0.2, side="left", **LBL))
    asc = film.add(Print("C14", -1300, -6800, 2100, rot=1.3, t_in=W(11, "سامراء"), pin=False, label="سامراء · ٢٠١٣", label_t=W(11, "العسكري") - 0.2))
    film.add(StringLine(sam, (-1300 + 700, -6800 + 1050), t_in=W(11, "سامراء") + 0.1, dur=0.6, sag=0.03, width=16))
    film.add(Counter(2700, -6300, 700, 6, W(12, "ستة") - 0.1, dur=0.6, suffix=" / 12", caption="من الأئمة الاثني عشر", rgb=GOLD))
    film.shot(L(10) + 0.4, 2500, -1800, 0.42, 0.0)
    film.shot(W(10, "الكاظم") + 0.4, 4300, -2600, 0.62, -0.6)
    film.shot(E(10), 4300, -2500, 0.66, -0.8)
    film.shot(W(11, "سامراء") + 0.4, -1300, -6600, 0.66, 0.6)
    film.shot(E(11), -1200, -6700, 0.7, 0.8)
    film.shot(W(12, "ستة") + 0.3, 2700, -6100, 0.6, 0.0)
    film.shot(W(12, "العراق") - 0.2, 500, -2500, 0.2, 0.0, radius=11000, strength=0.15)   # the four shrine cities together

    # ============================================================ TODAY (13-18)
    film.add(Card(4600, 6900, 3600, 1700, W(13, "حوزة") - 0.2, title="الحوزة العلمية", lines=["النجف · نحو ألف عام"], **CARD))
    marj = film.add(Card(4600, 9000, 3600, 1700, W(14, "المرجعية") - 0.2, title="المرجعية", lines=["يتبعها ملايين داخل العراق وخارجه"], **CARD))
    for k, tgt in enumerate((bag, sam, bas)):
        film.add(Route(naj, tgt, t_in=W(14, "داخل") - 0.2 + 0.2 * k, dur=1.0, bend=0.1 * (k - 1), width=26, rgb=GOLD, t_out=E(14) + 1.0))
    film.shot(L(13) + 0.4, 4300, 6700, 0.55, -0.4)
    film.shot(E(13), 4600, 6900, 0.66, -0.2)
    film.shot(W(14, "المرجعية") + 0.3, 4600, 8600, 0.6, 0.2)
    film.shot(W(14, "داخل") + 0.4, 2500, 1500, 0.2, 0.0, radius=11000, strength=0.15)

    film.add(XMarker(*mos, "الموصل", t_in=L(15) + 0.2, side="left", **LBL))
    film.add(Route(mos, bag, t_in=W(15, "يتقدم") - 0.3, dur=1.4, bend=0.08, width=55, rgb=RED))
    film.add(BigText("حزيران ٢٠١٤", 1900, -9600, 420, W(15, "صيف") - 0.1, rgb=CREAM, bar=RED, bar_h=0.92, grunge=False, shadow=False))
    film.shot(L(15) + 0.5, 0, -8000, 0.42, -0.4)
    film.shot(W(15, "بغداد") + 0.2, -300, -5000, 0.3, 0.0, radius=7000, strength=0.25)

    film.add(Stamp("الجهاد الكفائي", 4700, 9550, size=300, rot=-7, t_in=W(16, "الكفائي") - 0.1, rgb=RED))
    film.shot(W(16, "النجف") + 0.2, 4500, 8700, 0.55, 0.4)
    film.shot(W(16, "الكفائي") + 0.3, 4650, 9050, 0.72, 0.6)
    film.shot(E(16), 4600, 9000, 0.68, 0.4)

    film.add(Card(-3000, 9400, 3600, 1700, W(17, "المواكب") - 0.2, title="المواكب", lines=["طعام ومبيت للزائرين · مجاناً"], **CARD))
    film.add(Route(naj, kar, t_in=W(17, "الأربعين") - 0.2, dur=1.0, bend=0.2, width=40, rgb=GOLD))
    film.shot(L(17) + 0.4, -800, 5500, 0.36, 0.0, radius=5000, strength=0.3)
    film.shot(W(17, "المواكب") + 0.4, -3000, 9300, 0.62, -0.4)
    film.shot(E(17), -3000, 9400, 0.64, -0.6)

    film.shot(L(18) + 0.9, AX, -7800, 0.55, -0.2)
    film.shot(E(18), AX, -7750, 0.6, 0.0)

    # ============================================================ CLOSE (19-20)
    film.add(PenMark("ellipse", naj[0], naj[1], 900, 700, t_in=W(19, "قبر") - 0.1, dur=0.5, width=26, rgb=GOLD))
    film.shot(W(19, "قبر") + 0.2, 1000, 3500, 0.32, 0.0, radius=6000, strength=0.25)
    film.shot(W(19, "الملايين"), 1500, 2500, 0.17, 0.0, radius=14000, strength=0.12)
    film.add(BigText("أهل البيت والعراق", 500, -11200, 900, W(20, "هوية") - 0.3, rgb=CREAM, grunge=False))
    film.shot(L(20) + 1.0, 700, -1000, 0.11, 0.0, radius=22000, strength=0.08)
    film.shot(film.duration, 600, -1500, 0.1, 0.0, radius=24000, strength=0.06)

    # ============================================================ SOUND: a few hand-placed moments, no score
    cue("boom", title_t, 0.5)
    for ln in (5, 10, 13, 19):
        cue("riser", L(ln) - 1.2, 0.35, dur=1.1)
    for k in range(4):
        cue("heartbeat", L(15) + 0.2 + k * 0.95, 0.45)
    film.room_tone = [[0, film.duration]]

    film.fade_in, film.fade_out = 0.8, 2.0
    return film
