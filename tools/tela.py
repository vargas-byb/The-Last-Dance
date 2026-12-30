"""Gera as imagens da tela inicial: python3 tools/tela.py (precisa de pillow, fonttools, brotli)."""
import io, math, random, pathlib, json, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'src/tela'
W, H = 1920, 1080
TEMAS = json.loads(subprocess.check_output(['node', '-p', 'JSON.stringify(require(process.argv[1]).TEMAS)', str(root / 'src/temas.js')]))
T = {k: v['cena'] for k, v in TEMAS.items()}
rgb = lambda c, a=255: tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (a,)
layer = lambda: Image.new('RGBA', (W, H))
SPOT = 1540  # onde o boneco dança

def background(t, frame=0):
    bg, horizon, lights, beam, *_ = T[t]
    claro, tint = TEMAS[t].get('claro', False), TEMAS[t]['globo']
    img = Image.new('RGBA', (W, H), rgb(bg))
    d = ImageDraw.Draw(img)
    for y in range(H):  # céu escurece/clareia até o horizonte
        k = max(0, 1 - abs(y - 690) / 520) ** 2
        d.line([(0, y), (W, y)], fill=tuple(int(a + (b - a) * k) for a, b in zip(rgb(bg), rgb(horizon))))
    # pista em perspectiva
    rnd, top, floor = random.Random(7), 690, layer()
    blink = random.Random(100 + frame)
    f = ImageDraw.Draw(floor)
    tex = Image.open(root / 'src/ui/assets/stone-top.png').convert('L').resize((16, 16), 0)
    def pt(col, row):
        z = 1 / (1 - row / 11.5)  # linhas mais largas perto da câmera
        return (960 + col * 92 * z, top + (z - 1) * 75)
    for row in range(10):
        for col in range(-12, 12):
            quad = [pt(col + .03, row + .04), pt(col + .97, row + .04), pt(col + .97, row + .96), pt(col + .03, row + .96)]
            lit = rnd.random() < .2
            flash = blink.random() < .06
            shade = tex.getpixel((rnd.randrange(16), rnd.randrange(16))) / 255
            alpha = rnd.randint(120, 220) if lit else int(18 + 30 * shade)
            if flash: lit, alpha = not lit, 190 if not lit else 30
            f.polygon(quad, fill=rgb(rnd.choice(lights[:3]) if lit else lights[3], alpha))
    fade = Image.linear_gradient('L').resize((W, 260)).point(lambda v: min(255, v * 2))
    mask = Image.new('L', (W, H), 255); mask.paste(0, (0, 0, W, top)); mask.paste(fade, (0, top))
    floor.putalpha(Image.composite(floor.getchannel('A'), Image.new('L', (W, H)), mask))
    img.alpha_composite(floor.filter(ImageFilter.GaussianBlur(14))); img.alpha_composite(floor)
    # fachos de luz saindo do globo e poça de luz sob o boneco
    for x, w, a in ((SPOT, 250, 70), (SPOT - 420, 170, 30), (SPOT + 320, 150, 30)):
        l = layer(); ImageDraw.Draw(l).polygon([(SPOT - 12, 210), (SPOT + 12, 210), (x + w, 960), (x - w, 960)], fill=rgb(beam, a))
        img.alpha_composite(l.filter(ImageFilter.GaussianBlur(28)))
    l = layer(); ImageDraw.Draw(l).ellipse([SPOT - 230, 915, SPOT + 230, 1005], fill=rgb(beam, 120))
    img.alpha_composite(l.filter(ImageFilter.GaussianBlur(24)))
    # globo de espelhos em blocos
    d = ImageDraw.Draw(img)
    d.line([(SPOT, 0), (SPOT, 60)], fill=rgb(T[t][4]), width=4)
    s, r = 14, 84
    for gy in range(-6, 6):
        for gx in range(-6, 6):
            u, v = (gx + .5) * s / r, (gy + .5) * s / r
            if u * u + v * v > 1: continue
            k = max(0, 1 - math.hypot(u + .4, v + .45) / 1.6)
            if u * u + v * v < .92:  # espelhos passando: a esfera gira
                lon = math.asin(max(-1, min(1, u / math.sqrt(max(.01, 1 - v * v))))) + frame / 8 * math.pi / 3
                k = max(0, min(1, k + .3 * math.cos(6 * lon)))
            g = int((60 + 195 * k + rnd.randint(-30, 30)) if not claro else (30 + 190 * k + rnd.randint(-20, 20)))
            g = max(0, min(255, g))
            d.rectangle([SPOT + gx * s, 144 + gy * s, SPOT + gx * s + s - 2, 144 + gy * s + s - 2], fill=(*(min(255, g + c) for c in tint), 255))
    if claro:  # o rodapé do jogo é texto branco: precisa de uma faixa escura atrás
        shade = layer()
        for y in range(H - 110, H):
            ImageDraw.Draw(shade).line([(0, y), (W, y)], fill=rgb('#141417', min(230, int((y - H + 110) * 3.2))))
        img.alpha_composite(shade)
    return img.convert('RGB').resize((960, 540), Image.LANCZOS)

def title(t):
    font = io.BytesIO(); f = TTFont(root / 'src/ui/assets/script.woff2'); f.flavor = None; f.save(font)
    img = Image.new('RGBA', (680, 256))
    d = ImageDraw.Draw(img)
    for text, y, size in (('The Last', 0, 130), ('Dance', 108, 130)):
        font.seek(0); d.text((4, y), text, font=ImageFont.truetype(font, size), fill=rgb(T[t][4]))
    img.save(out / t / 'titulo.png', optimize=True)

def button(path, fill, edge, w=200):
    img = Image.new('RGBA', (w, 20), rgb(edge))
    d = ImageDraw.Draw(img)
    d.rectangle([1, 1, w - 2, 18], fill=rgb(fill))
    for p in ((0, 0), (w - 1, 0), (0, 19), (w - 1, 19)): img.putpixel(p, (0, 0, 0, 0))
    img.save(path)

def loading(t):
    """Fundo da tela de carregamento. A barra do jogo é branca e fica a ~83% da altura."""
    bg, horizon = T[t][:2]
    img = Image.new('RGBA', (W, H), rgb(bg))
    glow = layer()
    ImageDraw.Draw(glow).ellipse([260, 140, W - 260, 800], fill=rgb(horizon, 200))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(160)))
    if TEMAS[t].get('claro'):  # faixa escura para a barra branca aparecer
        ImageDraw.Draw(img).rounded_rectangle([390, 862, W - 390, 932], 20, fill=rgb('#141417'))
    img.convert('RGB').resize((960, 540), Image.LANCZOS).save(out / t / 'carregando.png', optimize=True)

for t in sys.argv[1:] or T:
    c = T[t]
    (out / t).mkdir(parents=True, exist_ok=True)
    frames = [background(t, n) for n in range(8)]
    frames[0].save(out / t / 'fundo.apng', format='PNG', save_all=True, append_images=frames[1:], duration=180, loop=0, optimize=True)
    title(t)
    *_, title_c, fill, edge, hover, main, ring = c
    loading(t)
    button(out / t / 'button.png', fill, edge)
    button(out / t / 'button_highlighted.png', hover, ring)
    button(out / t / 'button_disabled.png', '#3a3a3f', '#55555c')
    button(out / t / 'entrar.png', main, ring)
    button(out / t / 'entrar_hover.png', edge, '#ffffff')
