"""Generates the site's dummy illustrations (SVG) in the brand palette.
Replace them with professional photography before launch."""
import random, os
OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'assets', 'img')
os.makedirs(OUT, exist_ok=True)

EV, EVD, SAGE, SAGET, CH, BR = '#24453E', '#1A342E', '#9FB5A8', '#E3EBE5', '#C9AD84', '#8A6A45'
PORC, LIN, SAND = '#FBF9F6', '#F4EFE8', '#EAE3D9'
SKIN, SKIN_D, HAIR = '#D6A07C', '#C08766', '#2A211D'

def svg(w, h, body, defs=''):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice"><defs>{defs}</defs>{body}</svg>'

GRAIN = '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .05 0"/></filter>'
def grain(w, h): return f'<rect width="{w}" height="{h}" filter="url(#grain)"/>'
SOFT = '<filter id="soft"><feGaussianBlur stdDeviation="10"/></filter><filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter>'

# ───────── Doctor (male, neat beard, white coat) ─────────
def doctor(variant='portrait'):
    W, H = 800, 1000
    bgs = {
        'portrait': f'<rect width="{W}" height="{H}" fill="url(#bgA)"/><path d="M130 1000V430a270 270 0 0 1 540 0v570Z" fill="url(#arch)"/>',
        'clinic': f'<rect width="{W}" height="{H}" fill="url(#bgB)"/>'
                  f'<rect x="470" y="90" width="250" height="420" rx="125" fill="#fffdf9" opacity=".9"/><rect x="470" y="90" width="250" height="420" rx="125" fill="none" stroke="{CH}" stroke-width="3" opacity=".6"/>'
                  f'<line x1="595" y1="90" x2="595" y2="510" stroke="{CH}" stroke-width="2" opacity=".45"/><line x1="470" y1="300" x2="720" y2="300" stroke="{CH}" stroke-width="2" opacity=".45"/>'
                  + plant(90, 610, 1.25),
    }
    defs = GRAIN + SOFT + f'''
    <linearGradient id="bgA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{PORC}"/><stop offset="1" stop-color="{SAND}"/></linearGradient>
    <linearGradient id="bgB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{LIN}"/><stop offset="1" stop-color="#E4DACB"/></linearGradient>
    <linearGradient id="arch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCE6DF"/><stop offset="1" stop-color="#BFD0C5"/></linearGradient>
    <linearGradient id="coat" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F1ECE5"/><stop offset=".5" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E8E1D7"/></linearGradient>
    <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DDAA86"/><stop offset="1" stop-color="{SKIN_D}"/></linearGradient>'''
    cx = 400
    body = f'''
    {bgs[variant]}
    <ellipse cx="{cx}" cy="985" rx="330" ry="40" fill="{EVD}" opacity=".12" filter="url(#soft)"/>
    <!-- coat -->
    <path d="M90 1000C100 820 200 735 400 720C600 735 700 820 710 1000Z" fill="url(#coat)"/>
    <!-- scrubs V -->
    <path d="M338 726L400 870L462 726C440 716 360 716 338 726Z" fill="{EV}"/>
    <!-- neck -->
    <path d="M352 600h96v118c-20 26-76 26-96 0Z" fill="{SKIN_D}"/>
    <!-- lapels -->
    <path d="M338 726L400 870L360 1000H300L318 860L290 760Z" fill="#F7F3EE" stroke="#E2D9CC" stroke-width="2"/>
    <path d="M462 726L400 870L440 1000H500L482 860L510 760Z" fill="#F2ECE4" stroke="#E2D9CC" stroke-width="2"/>
    <!-- stethoscope -->
    <path d="M330 735C300 820 312 880 352 905" fill="none" stroke="#5B6B66" stroke-width="9" stroke-linecap="round"/>
    <path d="M470 735C505 815 500 860 472 900C452 930 452 955 470 975" fill="none" stroke="#5B6B66" stroke-width="9" stroke-linecap="round"/>
    <circle cx="474" cy="978" r="17" fill="{CH}" stroke="#8C7655" stroke-width="3"/>
    <circle cx="352" cy="905" r="8" fill="#5B6B66"/>
    <!-- pocket, pen, badge -->
    <rect x="535" y="850" width="92" height="12" rx="3" fill="#E5DDD2"/>
    <rect x="560" y="808" width="7" height="50" rx="3" fill="{EV}"/><rect x="560" y="806" width="7" height="12" rx="2" fill="{CH}"/>
    <rect x="170" y="842" width="96" height="40" rx="6" fill="#ffffff" stroke="#E2D9CC" stroke-width="2"/>
    <rect x="182" y="854" width="44" height="6" rx="3" fill="{EV}"/><rect x="182" y="866" width="64" height="5" rx="2.5" fill="{CH}"/>
    <!-- head -->
    <ellipse cx="292" cy="500" rx="20" ry="34" fill="{SKIN_D}"/>
    <ellipse cx="508" cy="500" rx="20" ry="34" fill="{SKIN_D}"/>
    <path d="M296 470C296 380 340 330 400 330S504 380 504 470C504 560 470 640 400 648C330 640 296 560 296 470Z" fill="url(#skin)"/>
    <!-- beard -->
    <path d="M298 500C300 590 344 652 400 656C456 652 500 590 502 500C492 540 470 556 448 560C430 548 370 548 352 560C330 556 308 540 298 500Z" fill="{HAIR}" opacity=".92"/>
    <path d="M362 560C380 548 420 548 438 560C424 572 376 572 362 560Z" fill="{HAIR}"/>
    <!-- hair -->
    <path d="M292 470C280 360 330 300 405 300C470 300 520 340 512 452C500 410 486 392 470 386C440 400 360 404 318 392C306 410 298 436 292 470Z" fill="{HAIR}"/>
    <!-- brows & nose (minimal, editorial style) -->
    <path d="M338 452Q360 442 380 450" stroke="{HAIR}" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M420 450Q440 442 462 452" stroke="{HAIR}" stroke-width="8" stroke-linecap="round" fill="none"/>
    <path d="M402 470Q392 512 404 522" stroke="#B07A5A" stroke-width="5" stroke-linecap="round" fill="none"/>
    <circle cx="360" cy="478" r="6" fill="{HAIR}"/><circle cx="440" cy="478" r="6" fill="{HAIR}"/>
    {grain(W, H)}'''
    return svg(W, H, body, defs)

def plant(x, y, s=1.0):
    leaves = ''
    for i, (a, l) in enumerate([(-55, 120), (-30, 150), (-8, 170), (15, 150), (40, 125), (62, 100), (-75, 90)]):
        leaves += f'<g transform="translate({x+60*s} {y}) rotate({a}) scale({s})"><path d="M0 0C-18 -{l*0.45} -10 -{l*0.85} 0 -{l}C10 -{l*0.85} 18 -{l*0.45} 0 0Z" fill="{SAGE if i % 2 else "#7F9C8D"}"/></g>'
    return leaves + f'<path d="M{x} {y}h{120*s}l-{14*s} {120*s}h-{92*s}Z" fill="#E6DCCD" stroke="{CH}" stroke-width="2"/>'

# ───────── Clinic interior ─────────
def interior(kind='room'):
    W, H = 1000, 800
    defs = GRAIN + SOFT + f'''
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{PORC}"/><stop offset="1" stop-color="{LIN}"/></linearGradient>
    <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2D7C7"/><stop offset="1" stop-color="#D3C5B1"/></linearGradient>
    <radialGradient id="light" cx=".5" cy=".3" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#F1E9DD"/></radialGradient>'''
    base = f'<rect width="{W}" height="{H}" fill="url(#wall)"/><rect y="610" width="{W}" height="190" fill="url(#floor)"/><line x1="0" y1="610" x2="{W}" y2="610" stroke="{CH}" stroke-width="2" opacity=".5"/>'
    if kind == 'room':
        body = base + f'''
        <path d="M110 610V250a130 130 0 0 1 260 0v360Z" fill="url(#light)" stroke="{CH}" stroke-width="3"/>
        <line x1="240" y1="120" x2="240" y2="610" stroke="{CH}" stroke-width="2" opacity=".5"/>
        <ellipse cx="240" cy="700" rx="220" ry="40" fill="#fff" opacity=".35" filter="url(#soft)"/>
        <!-- treatment bed -->
        <ellipse cx="610" cy="690" rx="290" ry="22" fill="{EVD}" opacity=".14" filter="url(#soft)"/>
        <rect x="420" y="505" width="400" height="70" rx="35" fill="{SAGE}"/>
        <path d="M420 540C420 460 470 420 540 420h20v120Z" fill="#8EA697"/>
        <rect x="420" y="560" width="400" height="22" rx="8" fill="#F4EFE8"/>
        <rect x="470" y="582" width="18" height="95" fill="#B9A588"/><rect x="752" y="582" width="18" height="95" fill="#B9A588"/>
        <rect x="560" y="490" width="160" height="26" rx="13" fill="#fff" opacity=".85"/>
        <!-- lamp -->
        <path d="M880 200v350" stroke="{BR}" stroke-width="5"/><path d="M880 200q-120 0-150 90" stroke="{BR}" stroke-width="5" fill="none"/>
        <ellipse cx="728" cy="300" rx="52" ry="20" fill="{CH}"/><ellipse cx="728" cy="312" rx="30" ry="8" fill="#fff8e6"/>
        <rect x="845" y="600" width="70" height="12" rx="6" fill="{BR}"/>
        <!-- cart with bottles -->
        <rect x="860" y="430" width="110" height="10" rx="5" fill="{EV}"/><rect x="860" y="520" width="110" height="10" rx="5" fill="{EV}"/>
        <rect x="866" y="430" width="6" height="180" fill="{EV}"/><rect x="958" y="430" width="6" height="180" fill="{EV}"/>
        <rect x="878" y="380" width="22" height="50" rx="6" fill="#fff"/><rect x="908" y="395" width="18" height="35" rx="5" fill="{CH}"/><rect x="934" y="372" width="20" height="58" rx="6" fill="#DCE6DF"/>
        {plant(30, 600, 1.0)}
        <circle cx="560" cy="250" r="70" fill="none" stroke="{CH}" stroke-width="4"/><circle cx="560" cy="250" r="60" fill="#F7F2EA"/>
        {grain(W, H)}'''
    else:  # reception
        body = base + f'''
        <rect x="0" y="0" width="{W}" height="610" fill="url(#wall)"/>
        <rect x="380" y="120" width="240" height="70" rx="35" fill="none" stroke="{CH}" stroke-width="3"/>
        <text x="500" y="166" text-anchor="middle" font-family="Georgia, serif" font-size="30" fill="{EV}" letter-spacing="3">DR. MUJAHID</text>
        <ellipse cx="500" cy="700" rx="360" ry="26" fill="{EVD}" opacity=".14" filter="url(#soft)"/>
        <path d="M200 430h600v240H200Z" fill="#F7F2EA"/><path d="M200 430h600v24H200Z" fill="{CH}"/>
        <rect x="200" y="454" width="600" height="216" fill="url(#light)"/>
        {''.join(f'<rect x="{230+i*48}" y="470" width="30" height="190" rx="15" fill="#EDE4D7"/>' for i in range(12))}
        <path d="M760 430c0-60 10-110 22-150M770 430c-6-50-30-90-60-110M780 430c10-40 40-70 70-80" stroke="#7F9C8D" stroke-width="5" fill="none"/>
        <circle cx="782" cy="276" r="16" fill="#F4E7E1"/><circle cx="708" cy="318" r="14" fill="#fff"/><circle cx="852" cy="348" r="13" fill="#F4E7E1"/>
        <rect x="740" y="380" width="70" height="52" rx="8" fill="{EV}"/>
        <path d="M60 610V200a110 110 0 0 1 220 0v410Z" fill="url(#light)" stroke="{CH}" stroke-width="3" opacity=".9"/>
        <path d="M720 610V200a110 110 0 0 1 220 0v410Z" fill="url(#light)" stroke="{CH}" stroke-width="3" opacity=".0"/>
        {plant(870, 600, .9)}
        <circle cx="300" cy="400" r="0"/>
        {grain(W, H)}'''
    return svg(W, H, body, defs)

# ───────── Product still lifes for treatment cards ─────────
def still(kind):
    W, H = 800, 600
    defs = GRAIN + SOFT + f'''
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{PORC}"/><stop offset="1" stop-color="{SAND}"/></linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#C7A57A"/><stop offset=".45" stop-color="#E7D2B1"/><stop offset="1" stop-color="#A8845A"/></linearGradient>
    <linearGradient id="green" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1A342E"/><stop offset=".45" stop-color="#3B6157"/><stop offset="1" stop-color="#1A342E"/></linearGradient>
    <linearGradient id="white" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#EAE3D9"/><stop offset=".45" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E2D9CC"/></linearGradient>'''
    stage = f'<rect width="{W}" height="{H}" fill="url(#bg)"/><circle cx="560" cy="210" r="190" fill="{SAGET}" opacity=".9"/><rect y="440" width="{W}" height="160" fill="#E4D9CA"/><ellipse cx="400" cy="452" rx="300" ry="16" fill="{EVD}" opacity=".12" filter="url(#soft)"/>'
    leaf = lambda x, y, a, s=1, c='#8EA697': f'<g transform="translate({x} {y}) rotate({a}) scale({s})"><path d="M0 0C-26 -60 -14 -120 0 -150C14 -120 26 -60 0 0Z" fill="{c}"/><path d="M0 0V-140" stroke="#6E8A7B" stroke-width="2"/></g>'
    k = {
        'serum': f'''{leaf(170, 450, -25)}{leaf(200, 452, 10, .8, "#A9BEB1")}
          <rect x="300" y="250" width="110" height="200" rx="22" fill="url(#glass)" opacity=".95"/><rect x="330" y="200" width="50" height="56" rx="8" fill="{EV}"/><ellipse cx="355" cy="190" rx="30" ry="26" fill="#2E5248"/>
          <rect x="318" y="320" width="74" height="60" rx="6" fill="#FBF9F6" opacity=".9"/><rect x="330" y="336" width="50" height="6" rx="3" fill="{EV}"/><rect x="330" y="350" width="36" height="5" rx="2.5" fill="{CH}"/>
          <rect x="450" y="350" width="150" height="100" rx="18" fill="url(#white)"/><rect x="440" y="330" width="170" height="36" rx="12" fill="{EV}"/>''',
        'facial': f'''<path d="M260 420C260 300 330 230 400 230S540 300 540 420Z" fill="url(#white)"/>
          <rect x="370" y="150" width="60" height="110" rx="26" fill="{EV}"/><rect x="384" y="250" width="32" height="70" rx="14" fill="{CH}"/>
          {''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ffffff" stroke="#D9E3DC" stroke-width="2" opacity=".9"/>' for x, y, r in [(230,260,14),(260,210,9),(560,250,12),(590,300,7),(520,200,8),(300,330,6)])}
          {leaf(620, 455, 20, .8)}''',
        'syringe': f'''{leaf(600, 452, 25)}
          <g transform="rotate(-24 400 330)"><rect x="210" y="300" width="300" height="56" rx="12" fill="url(#white)" stroke="#D6CCBD" stroke-width="2"/>
          {''.join(f'<line x1="{250+i*30}" y1="300" x2="{250+i*30}" y2="{318 if i%2 else 326}" stroke="{BR}" stroke-width="2"/>' for i in range(8))}
          <rect x="510" y="318" width="30" height="20" rx="4" fill="{CH}"/><rect x="540" y="325" width="90" height="6" rx="3" fill="#A9A9A2"/>
          <rect x="150" y="310" width="62" height="36" rx="6" fill="{EV}"/><rect x="120" y="296" width="30" height="64" rx="8" fill="{EV}"/></g>
          <rect x="250" y="360" width="64" height="90" rx="12" fill="url(#glass)"/><rect x="258" y="340" width="48" height="26" rx="5" fill="{EV}"/>''',
        'laser': f'''<path d="M330 450C330 330 350 250 380 210h60c30 40 50 120 50 240Z" fill="url(#white)" stroke="#DCD2C4" stroke-width="2"/>
          <rect x="372" y="150" width="76" height="70" rx="14" fill="{EV}"/><rect x="380" y="300" width="60" height="28" rx="8" fill="{CH}"/>
          <path d="M410 150L410 40" stroke="#E9CFA0" stroke-width="10" stroke-linecap="round" opacity=".9"/><path d="M410 150L410 40" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
          <circle cx="410" cy="40" r="26" fill="#F7E7C8" opacity=".6" filter="url(#blur3)"/>{leaf(210, 452, -20, .9)}''',
        'hair': f'''{''.join(f'<path d="M{200+i*18} 450C{190+i*18} 360 {240+i*20} 280 {220+i*22} 170" stroke="{HAIR if i%3 else "#4A3A30"}" stroke-width="4" fill="none" opacity=".85"/>' for i in range(14))}
          <rect x="520" y="230" width="44" height="220" rx="20" fill="url(#white)" stroke="#D6CCBD" stroke-width="2"/><rect x="520" y="330" width="44" height="120" rx="20" fill="#E9C38E" opacity=".85"/><rect x="514" y="214" width="56" height="30" rx="8" fill="{EV}"/>''',
        'body': f'''<rect x="210" y="380" width="380" height="70" rx="16" fill="url(#white)"/><rect x="230" y="340" width="340" height="48" rx="14" fill="{SAGE}"/>
          {''.join(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{c}"/>' for x, y, rx, ry, c in [(330,320,60,22,EV),(430,300,48,18,"#3B6157"),(500,286,36,14,EVD)])}
          {leaf(620, 452, 18, .9)}<rect x="170" y="300" width="46" height="150" rx="14" fill="url(#glass)"/><rect x="180" y="276" width="26" height="30" rx="5" fill="{EV}"/>''',
        'peel': f'''{''.join(f'<rect x="{x}" y="{y}" width="70" height="{450-y}" rx="16" fill="{c}" opacity=".92"/><rect x="{x+12}" y="{y-26}" width="46" height="30" rx="6" fill="{EV}"/>' for x, y, c in [(250,280,"url(#glass)"),(340,240,"url(#white)"),(430,300,"#BFD0C5")])}
          {leaf(580, 452, 22)}{leaf(610, 452, 50, .7, "#A9BEB1")}''',
        'consult': f'''<rect x="250" y="250" width="300" height="200" rx="14" fill="url(#white)" stroke="#DCD2C4" stroke-width="2"/>
          {''.join(f'<rect x="280" y="{285+i*32}" width="{220-i*30}" height="10" rx="5" fill="{EV if i==0 else "#D9D0C3"}"/>' for i in range(5))}
          <rect x="520" y="200" width="16" height="230" rx="8" fill="{EV}" transform="rotate(18 528 315)"/><rect x="520" y="200" width="16" height="30" rx="6" fill="{CH}" transform="rotate(18 528 315)"/>
          {leaf(200, 452, -18, .9)}''',
    }[kind]
    return svg(W, H, stage + k + grain(W, H), defs)

# ───────── Before / after skin close-ups ─────────
def skin(kind, after):
    W, H = 640, 800
    rnd = random.Random(kind)
    tones = {'acne': ('#E2B497', '#C98F70'), 'pigment': ('#DDAE8E', '#C58E6D'), 'hair': ('#E4B99C', '#CC9576'), 'scar': ('#E0B192', '#C78D6D'), 'peel': ('#DFB090', '#C68C6B'), 'prp': ('#2A211D', '#1C1512')}
    a, b = tones[kind]
    defs = GRAIN + SOFT + f'''<radialGradient id="sk" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="{a if kind != 'prp' else '#E2B497'}"/><stop offset="1" stop-color="{b if kind != 'prp' else '#C98F70'}"/></radialGradient>
    <filter id="pores"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="7"/><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .28  0 0 0 0 .2  0 0 0 {.16 if not after else .07} 0"/></filter>'''
    body = f'<rect width="{W}" height="{H}" fill="url(#sk)"/><rect width="{W}" height="{H}" filter="url(#pores)"/>'
    body += f'<ellipse cx="200" cy="200" rx="260" ry="200" fill="#fff" opacity="{.10 if not after else .22}" filter="url(#soft)"/>'
    if kind == 'acne' and not after:
        for _ in range(26):
            x, y, r = rnd.randint(40, 600), rnd.randint(60, 760), rnd.randint(5, 14)
            body += f'<circle cx="{x}" cy="{y}" r="{r*1.9}" fill="#C4614E" opacity=".25" filter="url(#blur3)"/><circle cx="{x}" cy="{y}" r="{r*.55}" fill="#D9846D" opacity=".8"/>'
    if kind == 'acne' and after:
        for _ in range(6):
            x, y, r = rnd.randint(40, 600), rnd.randint(60, 760), rnd.randint(6, 12)
            body += f'<circle cx="{x}" cy="{y}" r="{r*1.5}" fill="#C4614E" opacity=".08" filter="url(#blur3)"/>'
    if kind == 'pigment':
        for _ in range(9 if not after else 4):
            x, y, r = rnd.randint(60, 580), rnd.randint(80, 720), rnd.randint(30, 90)
            body += f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*.7}" fill="#8E5A3C" opacity="{.28 if not after else .07}" filter="url(#soft)"/>'
        for _ in range(40 if not after else 8):
            body += f'<circle cx="{rnd.randint(20,620)}" cy="{rnd.randint(20,780)}" r="{rnd.randint(2,5)}" fill="#7C4B30" opacity="{.45 if not after else .15}"/>'
    if kind == 'hair':
        for _ in range(170 if not after else 14):
            x, y = rnd.randint(10, 630), rnd.randint(10, 790); ang = rnd.uniform(-.5, .5); l = rnd.randint(10, 20)
            body += f'<line x1="{x}" y1="{y}" x2="{x+l*ang:.1f}" y2="{y+l}" stroke="#3A2A22" stroke-width="2.2" stroke-linecap="round" opacity="{.75 if not after else .3}"/>'
    if kind == 'scar':
        for _ in range(30 if not after else 9):
            x, y, r = rnd.randint(40, 600), rnd.randint(60, 760), rnd.randint(6, 16)
            body += f'<circle cx="{x}" cy="{y}" r="{r}" fill="#9D6448" opacity="{.28 if not after else .1}"/><circle cx="{x-2}" cy="{y-2}" r="{r*.7}" fill="#F2CDB5" opacity="{.3 if not after else .1}"/>'
    if kind == 'peel':
        for i in range(10 if not after else 3):
            y = 80 + i * 70
            body += f'<path d="M0 {y}Q320 {y-30 if i%2 else y+30} 640 {y}" stroke="#9C6A4E" stroke-width="2" fill="none" opacity="{.3 if not after else .1}"/>'
    if kind == 'prp':  # scalp
        dens = 60 if not after else 160
        for _ in range(dens):
            x, y = rnd.randint(0, 640), rnd.randint(0, 800)
            body += f'<path d="M{x} {y}q{rnd.randint(-30,30)} -60 {rnd.randint(-10,10)} -140" stroke="#2A211D" stroke-width="{rnd.uniform(2,3.5):.1f}" fill="none" opacity=".85"/>'
    body += grain(W, H)
    return svg(W, H, body, defs)

files = {
    'doctor-portrait.svg': doctor('portrait'),
    'doctor-clinic.svg': doctor('clinic'),
    'clinic-room.svg': interior('room'),
    'clinic-reception.svg': interior('reception'),
}
for k in ['serum', 'facial', 'syringe', 'laser', 'hair', 'body', 'peel', 'consult']:
    files[f'still-{k}.svg'] = still(k)
for k in ['acne', 'pigment', 'hair', 'scar', 'peel', 'prp']:
    files[f'skin-{k}-before.svg'] = skin(k, False)
    files[f'skin-{k}-after.svg'] = skin(k, True)
for n, c in files.items():
    open(os.path.join(OUT, n), 'w').write(c)
print(len(files), 'images')
