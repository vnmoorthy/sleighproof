import copy
from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.oxml.ns import qn
from lxml import etree

OUT = "/Users/moorthy/Downloads/Projects/Sleigh the backlog/app/deck/sleighproof.pptx"

NIGHT = RGBColor(0x02, 0x04, 0x0A)
NAVY2 = RGBColor(0x0B, 0x14, 0x30)
LINE = RGBColor(0x1D, 0x46, 0x60)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
MUTE = RGBColor(0xA9, 0xBE, 0xDF)
DIM = RGBColor(0x6F, 0x83, 0xBB)
GOLD = RGBColor(0x3D, 0xF5, 0xFF)
RED = RGBColor(0xFF, 0x33, 0x66)
GREEN = RGBColor(0x39, 0xFF, 0x9C)
BLUE = RGBColor(0x7A, 0xA2, 0xFF)
CYAN = RGBColor(0x3D, 0xF5, 0xFF)
VIOLET = RGBColor(0xFF, 0x2B, 0xD6)
DARK = RGBColor(0x1A, 0x14, 0x05)
SANS = "Arial"
MONO = "Menlo"

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]

P_NS = "http://schemas.openxmlformats.org/presentationml/2006/main"


def bg(slide):
    fill = slide.background.fill
    fill.gradient()
    fill.gradient_angle = 90
    stops = fill.gradient_stops
    stops[0].color.rgb = RGBColor(0x02, 0x04, 0x0A)
    stops[0].position = 0
    stops[1].color.rgb = RGBColor(0x07, 0x10, 0x26)
    stops[1].position = 1.0
    # snow dots
    import random
    rnd = random.Random(hash(len(prs.slides._sldIdLst)) & 0xFFFF)
    for _ in range(46):
        r = rnd.uniform(0.02, 0.06)
        d = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(rnd.uniform(0, 13.3)), Inches(rnd.uniform(0, 7.4)), Inches(r), Inches(r))
        d.fill.solid(); d.fill.fore_color.rgb = WHITE
        _alpha(d, rnd.randint(25, 75))
        d.line.fill.background()
        d.shadow.inherit = False


def _alpha(shape, pct):
    sf = shape.fill._xPr.find(qn("a:solidFill"))
    if sf is None:
        return
    clr = sf[0]
    for a in clr.findall(qn("a:alpha")):
        clr.remove(a)
    a = etree.SubElement(clr, qn("a:alpha"))
    a.set("val", str(int(pct * 1000)))


def box(slide, x, y, w, h, fill=NAVY2, line=LINE, radius=0.08, shape=MSO_SHAPE.ROUNDED_RECTANGLE, lw=1.5, alpha=None, dash=False):
    s = slide.shapes.add_shape(shape, Inches(x), Inches(y), Inches(w), Inches(h))
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        s.adjustments[0] = radius
    if fill is None:
        s.fill.background()
    else:
        s.fill.solid(); s.fill.fore_color.rgb = fill
        if alpha is not None:
            _alpha(s, alpha)
    if line is None:
        s.line.fill.background()
    else:
        s.line.color.rgb = line; s.line.width = Pt(lw)
        if dash:
            from pptx.enum.dml import MSO_LINE
            s.line.dash_style = MSO_LINE.DASH
    s.shadow.inherit = False
    s.text_frame.text = ""
    return s


def text(slide, x, y, w, h, runs, size=24, color=WHITE, bold=False, font=SANS, align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, italic=False, spacing=None):
    """runs: str, or list of paragraphs; each paragraph is str or list of (text, {opts})"""
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    paras = runs if isinstance(runs, list) else [runs]
    for i, para in enumerate(paras):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        if spacing:
            p.space_after = Pt(spacing)
        segs = para if isinstance(para, list) else [(para, {})]
        for seg in segs:
            if isinstance(seg, str):
                seg = (seg, {})
            t, o = seg
            r = p.add_run()
            r.text = t
            f = r.font
            f.name = o.get("font", font)
            f.size = Pt(o.get("size", size))
            f.bold = o.get("bold", bold)
            f.italic = o.get("italic", italic)
            f.color.rgb = o.get("color", color)
    return tb


def kicker(slide, t):
    return text(slide, 0.9, 0.62, 10, 0.4, t.upper(), size=15, color=GOLD, bold=True, font=MONO)


def footer(slide, n):
    text(slide, 0.9, 7.0, 6, 0.3, "SLEIGHPROOF", size=10, color=DIM, bold=True, font=MONO)
    text(slide, 11.4, 7.0, 1.1, 0.3, f"{n} / 10", size=10, color=DIM, font=MONO, align=PP_ALIGN.RIGHT)


def stamp(slide, x, y, w, h, label, color, rot, size=40, fill=None):
    s = box(slide, x, y, w, h, fill=fill, line=color, radius=0.12, lw=5)
    s.rotation = rot
    tf = s.text_frame
    tf.margin_left = tf.margin_right = 0
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
    r = p.add_run(); r.text = label
    r.font.name = MONO; r.font.size = Pt(size); r.font.bold = True; r.font.color.rgb = color
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    return s


def card(slide, x, y, w, h, title, title_color, sub, body, border=None, fill=NAVY2, title_size=26, body_size=15):
    b = box(slide, x, y, w, h, fill=fill, line=border or LINE, radius=0.07, lw=1.75, alpha=85)
    paras = [[(title, {"size": title_size, "bold": True, "color": title_color})]]
    if sub:
        paras.append([(sub, {"size": 13, "font": MONO, "color": title_color})])
    paras.append([(" ", {"size": 6})])
    for line in body if isinstance(body, list) else [body]:
        paras.append([(line, {"size": body_size, "color": MUTE})])
    t = text(slide, x + 0.28, y + 0.24, w - 0.56, h - 0.4, paras)
    return [b, t]


def notes(slide, t):
    slide.notes_slide.notes_text_frame.text = t


# --------------------------------------------------------------- transitions & animations
TRANSITIONS = [
    '<p:transition xmlns:p="%s" spd="slow"><p:fade/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:push dir="u"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="slow"><p:zoom dir="in"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:wipe dir="r"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:split orient="vert" dir="out"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:cover dir="l"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:push dir="l"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:wipe dir="u"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="med"><p:cover dir="u"/></p:transition>',
    '<p:transition xmlns:p="%s" spd="slow"><p:fade thruBlk="1"/></p:transition>',
]


def set_transition(slide, i):
    el = etree.fromstring(TRANSITIONS[i % len(TRANSITIONS)] % P_NS)
    sld = slide._element
    # insert after clrMapOvr (or cSld)
    anchor = sld.find(qn("p:clrMapOvr"))
    if anchor is None:
        anchor = sld.find(qn("p:cSld"))
    anchor.addnext(el)
    return el


def set_animations(slide, items):
    """items: list of (shape, delay_ms, effect) ; effect in {'fade','zoom','fly'}. All auto-play on slide start."""
    if not items:
        return
    ids = [3]
    def nid():
        ids[0] += 1
        return ids[0]
    effects = []
    for shp, delay, eff in items:
        spid = shp.shape_id
        cid = nid()
        set_id = nid()
        if eff == "zoom":
            preset = 53
            body = (
                f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{nid()}" dur="300"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
                f'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="{nid()}" dur="450" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>ppt_w</p:attrName></p:attrNameLst></p:cBhvr>'
                f'<p:tavLst><p:tav tm="0"><p:val><p:strVal val="#ppt_w*2.6"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_w"/></p:val></p:tav></p:tavLst></p:anim>'
                f'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="{nid()}" dur="450" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>ppt_h</p:attrName></p:attrNameLst></p:cBhvr>'
                f'<p:tavLst><p:tav tm="0"><p:val><p:strVal val="#ppt_h*2.6"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_h"/></p:val></p:tav></p:tavLst></p:anim>')
        elif eff == "fly":
            preset = 47  # ascend-like: fade + move up
            body = (
                f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{nid()}" dur="500"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
                f'<p:anim calcmode="lin" valueType="num"><p:cBhvr><p:cTn id="{nid()}" dur="500" decel="100000" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr>'
                f'<p:tavLst><p:tav tm="0"><p:val><p:strVal val="#ppt_y+0.06"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_y"/></p:val></p:tav></p:tavLst></p:anim>')
        else:
            preset = 10
            body = f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{nid()}" dur="600"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr></p:animEffect>'
        effects.append(
            f'<p:par><p:cTn id="{cid}" presetID="{preset}" presetClass="entr" presetSubtype="0" fill="hold" nodeType="withEffect">'
            f'<p:stCondLst><p:cond delay="{delay}"/></p:stCondLst><p:childTnLst>'
            f'<p:set><p:cBhvr><p:cTn id="{set_id}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>'
            f'<p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr>'
            f'<p:to><p:strVal val="visible"/></p:to></p:set>{body}</p:childTnLst></p:cTn></p:par>')
    xml = (
        f'<p:timing xmlns:p="{P_NS}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
        f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
        f'<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
        f'<p:par><p:cTn id="{nid()}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
        + "".join(effects) +
        f'</p:childTnLst></p:cTn></p:par>'
        f'</p:childTnLst></p:cTn></p:par>'
        f'</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
        f'<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
        f'</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>')
    el = etree.fromstring(xml)
    tr = slide._element.find(qn("p:transition"))
    (tr if tr is not None else slide._element.find(qn("p:clrMapOvr"))).addnext(el)


def new_slide():
    s = prs.slides.add_slide(BLANK)
    bg(s)
    return s


def ground(slide):
    g = slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(-2), Inches(6.55), Inches(17.3), Inches(3))
    g.fill.solid(); g.fill.fore_color.rgb = RGBColor(0xDC, 0xE6, 0xFA); g.line.fill.background(); g.shadow.inherit = False
    return g


slides_anims = []

# ============ 1 TITLE ============
s = new_slide()
s.shapes.add_picture('/Users/moorthy/Downloads/Projects/Sleigh the backlog/app/public/core.png', Inches(0.5), Inches(0.25), Inches(2.3), Inches(2.3))
moon = box(s, 11.0, 0.55, 1.15, 1.15, fill=RGBColor(0xFF, 0xF4, 0xD6), line=None, shape=MSO_SHAPE.OVAL)
moon2 = box(s, 11.35, 0.4, 1.15, 1.15, fill=RGBColor(0x08, 0x10, 0x2C), line=None, shape=MSO_SHAPE.OVAL)
k = text(s, 0.5, 1.85, 12.33, 0.4, "SLEIGH THE BACKLOG · VERCEL × FACTORY × ORION · SF 2026", size=15, color=GOLD, bold=True, font=MONO, align=PP_ALIGN.CENTER)
t = text(s, 0.5, 2.35, 12.33, 1.6, [[("Sleigh", {"color": WHITE}), ("proof", {"color": GOLD})]], size=100, bold=True, align=PP_ALIGN.CENTER)
tg = text(s, 0.5, 4.3, 12.33, 0.6, "No patch ships until it survives the trial.", size=32, color=WHITE, align=PP_ALIGN.CENTER)
sb = text(s, 0.5, 4.95, 12.33, 0.5, "Sleigh your backlog. Sleep soundly for the holidays.", size=20, color=MUTE, italic=True, align=PP_ALIGN.CENTER)
gnd = ground(s)
# gavel
gh = box(s, 1.2, 5.0, 1.5, 0.62, fill=RGBColor(0x8A, 0x4F, 0x28), line=None, radius=0.2)
gh.rotation = -25
gs = box(s, 1.95, 5.45, 0.18, 1.5, fill=RGBColor(0x6A, 0x38, 0x1A), line=None, radius=0.4)
gs.rotation = -25
st = stamp(s, 10.1, 5.45, 2.5, 0.9, "NICE ✓", GREEN, 8, size=38, fill=RGBColor(0x02, 0x04, 0x0A))
footer(s, 1)
set_transition(s, 0)
set_animations(s, [(k, 100, "fade"), (t, 300, "zoom"), (tg, 800, "fly"), (sb, 1100, "fly"), (gh, 1400, "fly"), (gs, 1400, "fly"), (st, 1900, "zoom")])
notes(s, "HOOK (0:00-0:15). \"Every team here can get an agent to write code. Nobody can get an agent's code merged without a human reading it. We built the fix: Sleighproof. No patch ships until it survives the trial.\"")

# ============ 2 PROBLEM ============
s = new_slide()
kicker(s, "The problem")
h = text(s, 0.9, 1.05, 7.2, 2.0, [[("Agents write code ", {}), ("faster", {"color": GREEN}), (" than humans can ", {}), ("trust", {"color": RED}), (" it.", {})]], size=42, bold=True)
l = text(s, 0.9, 3.0, 6.6, 1.3, "The bottleneck moved from writing the fix to believing it. Every agent PR still waits on a human, so the backlog keeps piling up.", size=20, color=MUTE)
b1l = text(s, 0.9, 4.65, 6, 0.3, "Code an agent can write", size=13, color=MUTE, font=MONO)
b1 = box(s, 0.9, 5.0, 6.2, 0.32, fill=GREEN, line=None, radius=0.5)
b2l = text(s, 0.9, 5.55, 6, 0.3, "Code a human can review", size=13, color=MUTE, font=MONO)
b2 = box(s, 0.9, 5.9, 1.2, 0.32, fill=RED, line=None, radius=0.5)
b2bg = box(s, 0.9, 5.9, 6.2, 0.32, fill=None, line=LINE, radius=0.5)
tickets = []
labels = [("BUG", "checkout TypeError"), ("BUG", "promo code case"), ("FIX", "float cents rounding"), ("BUG", "negative cart total"),
          ("PR", "agent patch #4512"), ("PR", "agent patch #4513"), ("PR", "agent patch #4514"), ("PR", "awaiting review…")]
import random
rr = random.Random(4)
for i, (tag, lab) in enumerate(labels):
    y = 6.05 - i * 0.62
    tk = box(s, 8.2 + rr.uniform(0, 0.4), y, 3.9, 0.52, fill=NAVY2, line=LINE, radius=0.18)
    tk.rotation = rr.uniform(-4, 4)
    tf = tk.text_frame; tf.margin_left = Inches(0.18)
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.LEFT
    r = p.add_run(); r.text = tag + "  "; r.font.name = MONO; r.font.size = Pt(13); r.font.bold = True; r.font.color.rgb = RED
    r = p.add_run(); r.text = lab; r.font.name = MONO; r.font.size = Pt(13); r.font.color.rgb = MUTE
    tickets.append(tk)
footer(s, 2)
set_transition(s, 1)
anims = [(h, 100, "fly"), (l, 400, "fly"), (b1l, 700, "fade"), (b2bg, 700, "fade"), (b1, 900, "fly"), (b2l, 700, "fade"), (b2, 1100, "fly")]
anims += [(tk, 600 + i * 200, "fly") for i, tk in enumerate(tickets)]
set_animations(s, anims)
notes(s, "PROBLEM (0:15-0:30). \"Agents write code faster than any of us can review it. The bottleneck isn't writing the fix anymore. It's trusting it. So agent PRs pile up waiting on a human, and the backlog grows anyway.\"")

# ============ 3 INSIGHT ============
s = new_slide()
k = text(s, 0.5, 1.6, 12.33, 0.4, "THE INSIGHT", size=15, color=GOLD, bold=True, font=MONO, align=PP_ALIGN.CENTER)
a = text(s, 0.5, 2.2, 12.33, 1.2, [[("Don't build ", {}), ("another agent.", {"color": MUTE})]], size=60, bold=True, align=PP_ALIGN.CENTER)
strike = box(s, 6.15, 2.72, 5.0, 0.12, fill=RED, line=None, radius=0.5)
b = text(s, 0.5, 3.35, 12.33, 1.4, [[("Build the ", {}), ("courtroom.", {"color": GOLD})]], size=76, bold=True, align=PP_ALIGN.CENTER)
c = text(s, 1.5, 5.0, 10.33, 0.8, [[("One agent writes the fix. Others attack it. ", {}), ("Code", {"color": WHITE, "bold": True}), (" decides the verdict, not vibes.", {})]], size=24, color=MUTE, align=PP_ALIGN.CENTER)
footer(s, 3)
set_transition(s, 2)
set_animations(s, [(k, 100, "fade"), (a, 300, "fly"), (strike, 1100, "fade"), (b, 1600, "zoom"), (c, 2300, "fly")])
notes(s, "INSIGHT (0:30-0:40). \"So we didn't build another agent. We built the courtroom. One agent writes the fix, other agents attack it, and code, not vibes, gives the verdict.\"")

# ============ 4 DEMO FLOW ============
s = new_slide()
kicker(s, "The live demo")
h = text(s, 0.9, 1.05, 12.0, 1.0, [[("From crash to shipped fix, with ", {}), ("zero humans typing.", {"color": GOLD})]], size=30, bold=True)
l = text(s, 0.9, 1.95, 11.5, 0.5, [[("The North Pole Toy Shop crashes on ", {}), ("santa50", {"font": MONO, "color": GOLD}), (". Watch the factory take it from there.", {})]], size=20, color=MUTE)
belt = box(s, 0.9, 5.55, 11.5, 0.26, fill=RGBColor(0x24, 0x36, 0x6E), line=LINE, radius=0.5)
stations = [("ELF", "Elf files it", "POST /api/elf/report", GREEN), ("DROID", "Droid patches", "droid exec · sandbox", BLUE),
            ("TRIAL", "Trial", "prosecute · defend · rule", RED), ("VERDICT", "Verdict", "Naughty or Nice", GOLD), ("SHIP", "Ship", "live + Gift Receipt", GOLD)]
st_shapes = []
for i, (ic, ti, sub, col) in enumerate(stations):
    x = 0.9 + i * 2.33
    ib = box(s, x + 0.45, 2.9, 1.25, 1.1, fill=NAVY2 if ic != "SHIP" else GOLD, line=col, radius=0.22, lw=2.25)
    tf = ib.text_frame; p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    r = p.add_run(); r.text = ic; r.font.name = MONO; r.font.bold = True; r.font.size = Pt(15); r.font.color.rgb = col if ic != "SHIP" else DARK
    tt = text(s, x, 4.15, 2.15, 1.2, [[(ti, {"size": 20, "bold": True})], [(sub, {"size": 12, "font": MONO, "color": MUTE})]], align=PP_ALIGN.CENTER)
    st_shapes.append((ib, tt))
    if i < 4:
        arr = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(x + 1.85), Inches(3.3), Inches(0.42), Inches(0.3))
        arr.fill.solid(); arr.fill.fore_color.rgb = DIM; arr.line.fill.background(); arr.shadow.inherit = False
        st_shapes.append((arr, None))
gift = box(s, 0.95, 5.2, 0.42, 0.42, fill=RED, line=GOLD, radius=0.15, lw=2.5)
footer(s, 4)
set_transition(s, 3)
anims = [(h, 100, "fly"), (l, 400, "fly"), (belt, 600, "fade")]
d = 800
for a_, b_ in st_shapes:
    anims.append((a_, d, "zoom"))
    if b_ is not None:
        anims.append((b_, d + 100, "fly"))
    d += 220
anims.append((gift, d, "zoom"))
set_animations(s, anims)
# motion path on gift: travel along the belt after it appears
notes(s, "DEMO FLOW (0:40-0:50, then switch to the app). \"Here's the whole flow. Production crashes, the Elf files the ticket, a real Factory Droid patches it in a sandbox, the court tries it, and only a Nice verdict ships. Let me show you live.\" Switch to the browser: http://localhost:3000/shop")

# ============ 5 THE TRIAL ============
s = new_slide()
kicker(s, "The trial")
h = text(s, 0.9, 1.05, 8.6, 1.2, [[("Three Claude agents argue. ", {}), ("Code", {"color": GOLD}), (" gives the verdict.", {})]], size=40, bold=True)
c1 = card(s, 0.9, 2.45, 3.7, 2.05, "Prosecutor", RED, "claude-haiku", "Writes adversarial tests: stacked promos driving the total negative, duplicate codes, float cents.", border=RED)
c2 = card(s, 4.8, 2.45, 3.7, 2.05, "Defender", CYAN, "claude-haiku", "Objects to invalid or out-of-scope tests, so the Droid isn't punished for an unfair charge.", border=CYAN)
c3 = card(s, 8.7, 2.45, 3.7, 2.05, "Judge", GOLD, "claude-sonnet", "Rules on each objection: sustained or overruled. It can't touch a test result.", border=GOLD)
code = box(s, 0.9, 4.75, 7.2, 1.95, fill=RGBColor(0x06, 0x0C, 0x24), line=GOLD, radius=0.07, lw=2)
ct = text(s, 1.15, 4.92, 6.8, 1.7, [
    [("// deterministic gate: the LLMs only get to lower the score", {"color": DIM})],
    [("if ", {"color": VIOLET}), ("(!tests.every(t => t.", {}), ("failsOnOriginal", {"color": RED}), (")) reject()", {})],
    [("if ", {"color": VIOLET}), ("(results.some(t => t.red && !t.", {}), ("sustained", {"color": GREEN}), (")) ", {}), ("return ", {"color": VIOLET}), ("NAUGHTY", {"color": RED})],
    [("return ", {"color": VIOLET}), ("NICE", {"color": GOLD}), ("(score(coverage, blast, paths, secrets))", {})],
], size=13, font=MONO, color=RGBColor(0xC9, 0xD6, 0xF5), spacing=6)
nt = text(s, 8.4, 4.8, 4.1, 1.9, [
    [("Prosecutor tests must ", {}), ("fail on the original code", {"color": RED, "bold": True}), (". Then the suite runs against the patch in ", {}), ("parallel sandboxes", {"color": GOLD, "bold": True}), (".", {})],
    [("Naughty sends the failing tests back to the Droid. Up to ", {}), ("3 rounds", {"color": WHITE, "bold": True}), (".", {})],
], size=15, color=MUTE, spacing=10)
stp = stamp(s, 9.6, 0.95, 2.9, 0.95, "NAUGHTY", RED, -10, size=36)
footer(s, 5)
set_transition(s, 4)
set_animations(s, [(h, 100, "fly"), (c1[0], 400, "zoom"), (c1[1], 450, "fade"), (c2[0], 600, "zoom"), (c2[1], 650, "fade"), (c3[0], 800, "zoom"), (c3[1], 850, "fade"),
                   (code, 1100, "fly"), (ct, 1300, "fade"), (nt, 1500, "fly"), (stp, 2400, "zoom")])
notes(s, "THE TRIAL. \"The Prosecutor is Claude Haiku. It reads the ticket and the diff and writes tests designed to break the patch: stacked promo codes that push the total negative, duplicate codes, float cents. Key point: each of those tests has to FAIL on the original code, or it doesn't count. That proves it targets the real bug. The Defender can object to unfair tests, and the Judge, Claude Sonnet, rules. But the verdict is computed in code. Any red test that wasn't sustained on objection means Naughty. The LLMs can lower a score. They can never flip a red test to green.\"")

# ============ 6 ARCHITECTURE ============
s = new_slide()
kicker(s, "Architecture")
h = text(s, 0.9, 1.05, 11.5, 0.8, "Every arrow is an event in the ledger.", size=40, bold=True)


def node(x, y, w, hh, tag, title, sub, col, fill=NAVY2, dash=False, tcol=WHITE, scol=MUTE):
    b = box(s, x, y, w, hh, fill=fill, line=col, radius=0.1, lw=2, dash=dash)
    t = text(s, x + 0.18, y + 0.12, w - 0.3, hh - 0.2, [[(tag, {"size": 10, "font": MONO, "bold": True, "color": col if fill == NAVY2 else RGBColor(0x5A, 0x3A, 0x06)})], [(title, {"size": 16, "bold": True, "color": tcol})], [(sub, {"size": 11, "color": scol})]])
    return b, t


def arrow(x1, y1, x2, y2, col=MUTE):
    from pptx.enum.shapes import MSO_CONNECTOR
    c = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(x1), Inches(y1), Inches(x2), Inches(y2))
    c.line.color.rgb = col; c.line.width = Pt(2)
    ln = c.line._get_or_add_ln()
    tail = etree.SubElement(ln, qn("a:tailEnd")); tail.set("type", "triangle")
    return c


Y1, Y2, Y3 = 2.05, 3.75, 5.55
nodes = [
    node(0.6, Y1, 2.3, 1.15, "TOY SHOP", "Elf reporter", "crash → card", GREEN),
    node(3.3, Y1, 2.6, 1.15, "INTAKE", "North Pole Board", "Filed → Droid → Trial → Ship", BLUE),
    node(6.3, Y1, 3.0, 1.15, "CONTROL PLANE", "Trial Orchestrator", "SSE stream · rounds ≤ 3", GOLD),
    node(9.7, Y1, 3.0, 1.15, "AUTOPILOT", "Runs while you sleep", "prod error = new trial", VIOLET, dash=True),
    node(0.6, Y2, 2.3, 1.3, "VALIDITY", "Tests fail on original", "then pass on the patch", GREEN),
    node(3.3, Y2, 2.6, 1.3, "SANDBOX · fresh clone", "Factory Droid", "droid exec stream-json", BLUE),
    node(6.3, Y2, 3.0, 1.3, "THE TRIAL · Claude", "Prosecutor · Defender · Judge", "haiku · haiku · sonnet", RED),
    node(9.7, Y2, 3.0, 1.3, "GATE · in code", "Deterministic Gate + Nice Score", "red test = NAUGHTY", GOLD),
    node(0.6, Y3, 8.7, 1.05, "LEDGER · append-only", "Replay any trial, event by event", "elf.filed · droid.tool · tests.validity · court.rule · verdict", DIM),
    node(9.7, Y3, 3.0, 1.05, "SHIP", "Gift Receipt", "SHA-256 · tokens · cost · QR", GOLD, fill=GOLD, tcol=DARK, scol=RGBColor(0x3D, 0x2B, 0x05)),
]
arrows = [arrow(2.9, Y1 + 0.57, 3.3, Y1 + 0.57), arrow(5.9, Y1 + 0.57, 6.3, Y1 + 0.57), arrow(9.7, Y1 + 0.57, 9.3, Y1 + 0.57, VIOLET),
          arrow(7.0, Y1 + 1.15, 4.6, Y2), arrow(5.9, Y2 + 0.65, 6.3, Y2 + 0.65), arrow(9.3, Y2 + 0.65, 9.7, Y2 + 0.65),
          arrow(11.2, Y2 + 1.3, 11.2, Y3, GOLD), arrow(2.9, Y2 + 0.65, 3.3, Y2 + 0.65, GREEN)]
nl = text(s, 6.4, Y2 + 1.36, 3.3, 0.3, "NAUGHTY → back to the Droid", size=11, color=RED, font=MONO)
footer(s, 6)
set_transition(s, 5)
anims = [(h, 100, "fly")]
d = 300
for b_, t_ in nodes:
    anims += [(b_, d, "zoom"), (t_, d + 80, "fade")]
    d += 180
anims += [(a_, d + i * 90, "fade") for i, a_ in enumerate(arrows)]
anims.append((nl, d + 800, "fade"))
set_animations(s, anims)
notes(s, "ARCHITECTURE. \"Under the hood: the Elf reporter files a card on the North Pole Board. The orchestrator clones the repo fresh into a sandbox for each trial and runs the Factory Droid headless with stream-json, so you see every tool call live. The court runs on Claude. The gate is plain code. A Nice verdict promotes the patch to the live shop and prints a receipt. Every one of those arrows is an event in an append-only ledger, so any trial can be replayed. Autopilot closes the loop: production errors start trials on their own.\"")

# ============ 7 PROOF ============
s = new_slide()
kicker(s, "Proof, not promises")
h = text(s, 0.9, 1.05, 8.2, 0.9, "Measured on the live Toy Shop crash.", size=32, bold=True)
stats = [("26s", GOLD, "for the real Factory Droid to fix the checkout crash"), ("12", WHITE, "Droid turns · claude-opus-5-5"),
         ("0", GREEN, "human-typed tickets. Production filed it."), ("100%", RED, "of counted prosecutor tests verified to fail on the original code"),
         ("3", WHITE, "AI agents in court, plus a gate no LLM can override"), ("SHA-256", BLUE, "on every Gift Receipt, with every trial replayable")]
st_sh = []
for i, (num, col, lab) in enumerate(stats):
    x = 0.9 + (i % 3) * 2.62
    y = 2.2 + (i // 3) * 2.3
    b_ = box(s, x, y, 2.45, 2.1, fill=NAVY2, line=LINE, radius=0.08, alpha=85)
    t_ = text(s, x + 0.22, y + 0.2, 2.1, 1.8, [[(num, {"size": 48 if len(num) < 5 else 30, "bold": True, "color": col})], [(lab, {"size": 12, "color": MUTE})]], spacing=6)
    st_sh.append((b_, t_))
rc = box(s, 9.2, 1.0, 3.3, 5.75, fill=RGBColor(0xFB, 0xF8, 0xEF), line=None, radius=0.02, shape=MSO_SHAPE.RECTANGLE)
INK = RGBColor(0x1A, 0x1A, 0x1A)
rt = text(s, 9.4, 1.2, 2.9, 5.4, [
    [("NORTH POLE TOY SHOP", {"bold": True, "size": 14})], [("*** GIFT RECEIPT ***", {"size": 11})], [("- - - - - - - - - - - - - -", {"size": 10})],
    [("CARD ....... NP-0001", {})], [("BUG ........ santa50 TypeError", {})], [("ROUNDS ..... 1", {})], [("TESTS ...... all green", {})],
    [("VALIDITY ... fail→pass ✓", {})], [("DIFF SHA256  9f2c…e41a", {})], [("SANDBOX .... sbx_7k2…", {})], [("DROID ...... opus-5-5 · 26s", {})],
    [("COURT ...... haiku/haiku/sonnet", {})], [("- - - - - - - - - - - - - -", {"size": 10})],
    [("NICE ✓ 93", {"bold": True, "size": 24, "color": RGBColor(0xA3, 0x6A, 0x00)})], [("[ QR → live shop ]", {"size": 11})], [("RETURN GIFT = ROLLBACK", {"size": 10})],
], size=11, font=MONO, color=INK, align=PP_ALIGN.CENTER, spacing=2)
footer(s, 7)
set_transition(s, 6)
anims = [(h, 100, "fly")]
for i, (b_, t_) in enumerate(st_sh):
    anims += [(b_, 400 + i * 160, "zoom"), (t_, 450 + i * 160, "fade")]
anims += [(rc, 1500, "fly"), (rt, 1700, "fade")]
set_animations(s, anims)
notes(s, "PROOF (after the live demo). \"These are real numbers from that run. The Factory Droid fixed the crash in about 26 seconds, in 12 turns. Zero tickets typed by a human. Every prosecutor test we count was verified to fail on the original code first. And every ship has a receipt with the SHA-256 of the diff, the sandbox ids, and per-agent tokens and cost. Return gift is a one-tap rollback.\"")

# ============ 8 SPONSOR TECH ============
s = new_slide()
kicker(s, "Built on")
h = text(s, 0.9, 1.05, 11.5, 0.9, "Real sponsor tech, wired end to end.", size=40, bold=True)
sp = [("Factory Droid", BLUE, ["droid exec, headless", "--auto medium, stream-json", "a fresh clone per trial", "tool calls streamed live"]),
      ("Claude", RGBColor(0xFF, 0x9A, 0x76), ["Prosecutor · haiku", "Defender · haiku", "Judge · sonnet", "tokens + cost on the receipt"]),
      ("▲ Vercel", WHITE, ["Next.js 16 App Router", "SSE trial streams", "Vercel deploy", "Sandbox-ready runner"])]
sp_sh = []
for i, (ti, col, items) in enumerate(sp):
    x = 0.9 + i * 3.9
    sp_sh.append(card(s, x, 2.15, 3.7, 2.9, ti, col, "LIVE", ["›  " + it for it in items], border=col, title_size=28, body_size=15))
rl = text(s, 0.9, 5.4, 2.0, 0.4, "ROADMAP →", size=14, color=DIM, bold=True, font=MONO)
chips = ["Vercel Board adapter", "@vercel/sandbox runner", "eve court agents", "Automations: nightly Naughty Sweep", "Sign in with Vercel", "PR + receipt"]
ch_sh = []
x, y = 2.5, 5.35
for c_ in chips:
    w = 0.32 + len(c_) * 0.105
    if x + w > 12.5:
        x, y = 2.5, y + 0.55
    cb = box(s, x, y, w, 0.42, fill=None, line=VIOLET, radius=0.5, dash=True)
    tf = cb.text_frame; tf.margin_left = tf.margin_right = 0; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
    r = p.add_run(); r.text = c_; r.font.name = MONO; r.font.size = Pt(11); r.font.bold = True; r.font.color.rgb = VIOLET
    ch_sh.append(cb)
    x += w + 0.15
footer(s, 8)
set_transition(s, 7)
anims = [(h, 100, "fly")]
for i, (b_, t_) in enumerate(sp_sh):
    anims += [(b_, 400 + i * 200, "zoom"), (t_, 450 + i * 200, "fade")]
anims.append((rl, 1200, "fade"))
anims += [(c_, 1300 + i * 120, "zoom") for i, c_ in enumerate(ch_sh)]
set_animations(s, anims)
notes(s, "SPONSOR TECH. \"Everything on the top row is live today. A real Factory Droid via the droid CLI, Claude for the whole court, and Next.js 16 deployed on Vercel. The runner is an interface built for Vercel Sandbox. The dashed row is our roadmap, and we're being honest that it's not built yet: a Vercel Board adapter, the @vercel/sandbox runner, the court roles packaged as eve agents, and a nightly Factory Automations 'Naughty Sweep' that puts the whole backlog on trial.\"")

# ============ 9 WHY IT WINS ============
s = new_slide()
kicker(s, "Why it wins")
h = text(s, 0.9, 1.05, 11.5, 1.0, [[("Every team adopting agents needs a ", {}), ("trust layer.", {"color": GOLD})]], size=34, bold=True)
pil = [("Agent-agnostic", GOLD, "Any agent can sit in the dock. The court doesn't care who wrote the patch."),
       ("Deterministic", RED, "Tests decide. A model can't be sweet-talked past a red test."),
       ("Auditable", BLUE, "A SHA-256 receipt and an append-only ledger. Replay any decision."),
       ("Autonomous", GREEN, "Autopilot turns production errors into shipped fixes overnight.")]
pl_sh = []
for i, (ti, col, body) in enumerate(pil):
    x = 0.9 + i * 2.92
    bar = box(s, x, 2.3, 2.75, 0.1, fill=col, line=None, radius=0.5)
    pl_sh.append([bar] + card(s, x, 2.45, 2.75, 2.6, ti, col, None, body, title_size=19, body_size=15))
wd = text(s, 0.9, 5.45, 11.5, 0.8, [[("More agents means more code to trust. ", {}), ("The courtroom gets more valuable with every agent you add.", {"color": GOLD, "bold": True})]], size=20, color=WHITE)
footer(s, 9)
set_transition(s, 8)
anims = [(h, 100, "fly")]
for i, grp in enumerate(pl_sh):
    for j, g in enumerate(grp):
        anims.append((g, 400 + i * 180 + j * 40, "zoom" if j == 1 else "fade"))
anims.append((wd, 1400, "fly"))
set_animations(s, anims)
notes(s, "WHY IT WINS. \"Every company rolling out coding agents hits the same wall: who checks the agent's work? Sleighproof is that trust layer. It's agent-agnostic, so any agent can be the defendant. It's deterministic, because tests decide. It's auditable, with receipts and a replayable ledger. And it's autonomous, because Autopilot runs it overnight. The more agents you add, the more valuable the courtroom gets.\"")

# ============ 10 CLOSE ============
s = new_slide()
lines = [("Droids", BLUE, " write it."), ("The court", RED, " tries it."), ("Vercel", WHITE, " ships it."), ("The receipt", GOLD, " proves it.")]
ln_sh = []
for i, (a_, col, b_) in enumerate(lines):
    ln_sh.append(text(s, 0.5, 1.0 + i * 0.95, 12.33, 0.9, [[(a_, {"color": col}), (b_, {})]], size=50, bold=True, align=PP_ALIGN.CENTER))
repo = box(s, 2.9, 5.0, 7.53, 0.75, fill=RGBColor(0x0B, 0x16, 0x38), line=GOLD, radius=0.2, lw=2.5)
tf = repo.text_frame; tf.vertical_anchor = MSO_ANCHOR.MIDDLE
p = tf.paragraphs[0]; p.alignment = PP_ALIGN.CENTER
r = p.add_run(); r.text = "github.com/vnmoorthy/sleighproof"; r.font.name = MONO; r.font.size = Pt(20); r.font.color.rgb = GOLD
cl = text(s, 0.5, 5.95, 12.33, 0.5, "Sleigh your backlog. Sleep soundly for the holidays.", size=18, color=MUTE, italic=True, align=PP_ALIGN.CENTER)
gnd = ground(s)
sh = stamp(s, 10.0, 0.7, 2.6, 0.85, "SHIPPED", GOLD, -8, size=30, fill=RGBColor(0x0B, 0x16, 0x38))
footer(s, 10)
set_transition(s, 9)
set_animations(s, [(ln_sh[0], 200, "fly"), (ln_sh[1], 700, "fly"), (ln_sh[2], 1200, "fly"), (ln_sh[3], 1700, "fly"), (repo, 2300, "zoom"), (cl, 2600, "fade"), (sh, 3000, "zoom")])
notes(s, "CLOSE (2:45-3:00). \"Droids write it. The court tries it. Vercel ships it. The receipt proves it. That's Sleighproof. Sleigh your backlog, and sleep soundly for the holidays. Thank you.\" Leave the repo URL up during Q&A.")

prs.save(OUT)
print("saved", OUT)
