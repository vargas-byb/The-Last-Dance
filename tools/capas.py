"""Gera as capas e o logo do nome: python3 tools/capas.py"""
import math, random, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageOps

aqui = pathlib.Path(__file__).resolve().parent
out = aqui.parent / 'src/cosmeticos'
W, H = 80, 128  # face de fora da capa
S = 8  # textura do jogo: 64x32 vezes S
N = {'2': '1111100001111111000011111', '0': '1111110001100011000111111', '7': '1111100001000100010000100'}

def ceu(*cores):
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        k = y / (H - 1) * (len(cores) - 1); i = min(int(k), len(cores) - 2); f = k - i
        d.line([(0, y), (W, y)], fill=tuple(int(a + (b - a) * f) for a, b in zip(cores[i], cores[i + 1])) + (255,))
    return im

def brilho(im, desenho, raio=3):
    """desenha numa camada e soma o halo dela."""
    l = Image.new('RGBA', (W, H)); desenho(ImageDraw.Draw(l))
    g = l.filter(ImageFilter.GaussianBlur(raio))
    im.alpha_composite(g); im.alpha_composite(g); im.alpha_composite(l)

def estrela(d, x, y, r, cor):
    d.line([(x - r, y), (x + r, y)], fill=cor); d.line([(x, y - r), (x, y + r)], fill=cor); d.point((x, y), fill=(255, 255, 255))

def moldura(im, cor):
    d = ImageDraw.Draw(im)
    d.rectangle([2, 2, W - 3, H - 3], outline=cor)
    for x, y in ((2, 2), (W - 3, 2), (2, H - 3), (W - 3, H - 3)):
        d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=cor)
    return im

def virada():
    im = ceu((5, 6, 28), (22, 20, 70), (74, 36, 96))
    r = random.Random(1); d = ImageDraw.Draw(im)
    for _ in range(110):
        d.point((r.randrange(W), r.randrange(90)), fill=(170, 180, 235, 255))
    def fogo(x, y, raio, cor, seed):
        def f(d):
            r = random.Random(seed)
            for i in range(22):
                a = i * math.tau / 22 + r.random() * .1; fim = raio * r.uniform(.8, 1.1)
                for k in range(4, 11):
                    t = k / 10
                    d.point((x + math.cos(a) * fim * t, y + math.sin(a) * fim * t + 4 * t * t), fill=cor + (int(90 + 165 * t),))
                d.point((x + math.cos(a) * fim, y + math.sin(a) * fim + 4), fill=(255, 255, 255))
            estrela(d, x, y, 2, cor)
        brilho(im, f, 2)
    fogo(27, 29, 23, (255, 205, 60), 2); fogo(58, 52, 18, (255, 110, 180), 3); fogo(21, 66, 13, (110, 210, 255), 4); fogo(61, 17, 10, (130, 255, 180), 5)
    d = ImageDraw.Draw(im); x = 0
    while x < W:  # cidade com janelas acesas
        lw, h = r.randrange(6, 12), r.randrange(10, 24)
        d.rectangle([x, H - h, x + lw - 1, H], fill=(8, 6, 22))
        for yy in range(H - h + 2, H - 4, 4):
            for xx in range(x + 1, x + lw - 1, 3):
                if r.random() < .35: d.point((xx, yy), fill=(255, 214, 110))
        x += lw
    def ano(d):
        for i, c in enumerate('2027'):
            for p, b in enumerate(N[c]):
                if b == '1':
                    x, y = 7 + i * 17 + p % 5 * 3, 84 + p // 5 * 4
                    d.rectangle([x, y, x + 2, y + 3], fill=(255, 245 - p * 5, 160 - p * 6))
    sombra = Image.new('RGBA', (W, H)); ano(ImageDraw.Draw(sombra))
    preto = Image.new('RGBA', (W, H), (40, 16, 0, 255))
    im.paste(preto, (2, 2), sombra.getchannel('A'))
    brilho(im, ano)
    return moldura(im, (255, 208, 80))

def ultima_danca():
    im = ceu((20, 6, 44), (68, 28, 118), (26, 10, 52))
    cx, cy, R = 40, 40, 24
    for x, cor in ((-6, (255, 90, 190)), (22, (150, 110, 255)), (58, (255, 90, 190)), (86, (110, 190, 255))):
        l = Image.new('RGBA', (W, H)); ImageDraw.Draw(l).polygon([(cx, cy), (x - 10, H), (x + 10, H)], fill=cor + (80,))
        im.alpha_composite(l.filter(ImageFilter.GaussianBlur(3)))
    halo = Image.new('RGBA', (W, H)); ImageDraw.Draw(halo).ellipse([cx - R - 5, cy - R - 5, cx + R + 5, cy + R + 5], fill=(200, 160, 255, 130))
    im.alpha_composite(halo.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(im); r = random.Random(8)
    d.line([(cx, 0), (cx, cy - R)], fill=(233, 227, 166), width=1)
    for gy in range(-6, 6):
        for gx in range(-6, 6):
            u, v = (gx + .5) / 6, (gy + .5) / 6
            if u * u + v * v > 1.04: continue
            k = max(0, 1 - math.hypot(u + .4, v + .45) / 1.7) + r.uniform(-.12, .12)
            cor = tuple(max(0, min(255, int(a + (b - a) * k))) for a, b in zip((74, 44, 130), (255, 250, 255)))
            if r.random() < .1: cor = r.choice([(255, 140, 210), (150, 220, 255), (240, 230, 160)])
            d.rectangle([cx + gx * 4, cy + gy * 4, cx + gx * 4 + 2, cy + gy * 4 + 2], fill=cor)
    brilho(im, lambda d: [estrela(d, x, y, s, (240, 232, 180)) for x, y, s in ((25, 27, 5), (58, 50, 3), (12, 66, 3), (68, 20, 4), (64, 76, 2), (16, 14, 2))], 1)
    d = ImageDraw.Draw(im); topo = 90
    pt = lambda c, l: (cx + c * 11 * (1 + l * .3), topo + l * 4 + l * l * 1.1)
    for l in range(5):  # pista em perspectiva
        for c in range(-5, 5):
            acesa = (c + l) % 2 == 0
            d.polygon([pt(c, l), pt(c + 1, l), pt(c + 1, l + 1), pt(c, l + 1)], fill=r.choice([(185, 140, 255), (255, 122, 200), (233, 227, 166)]) if acesa else (44, 22, 82), outline=(22, 8, 44))
    return moldura(im, (233, 227, 166))

def globo(lado):
    """O globo do atelas sem o quadrado preto em volta."""
    g = Image.open(aqui / 'atelas.png').convert('RGBA').crop((72, 72, 440, 440))
    g.putalpha(g.convert('L').point(lambda v: 255 if v > 30 else 0))
    return g.resize((lado, lado), Image.LANCZOS)

def atelas(fundo, inverte):
    im = Image.new('RGBA', (W, H), fundo)
    g = globo(62)
    if inverte:
        a = g.getchannel('A'); g = ImageOps.invert(g.convert('RGB')).convert('RGBA'); g.putalpha(a)
    im.alpha_composite(g, (9, 30))
    return im

capas = {'virada': virada(), 'ultima-danca': ultima_danca(),
         'atelas': atelas((0, 0, 0, 255), False), 'atelas-branca': atelas((244, 244, 246, 255), True)}
for nome, arte in capas.items():
    cape = Image.new('RGBA', (64 * S, 32 * S))
    cape.paste(arte.getpixel((0, H // 2)), (0, 0, 22 * S, 17 * S))
    cape.paste(arte, (S, S)); cape.paste(ImageOps.mirror(arte), (12 * S, S))
    cape.save(out / f'{nome}.png')

# logo ao lado do nome: o ícone do atelas
ic = Image.open(aqui / 'atelas.png').convert('RGBA').resize((72, 72), Image.LANCZOS)
ic.save(out / 'logo.png')

p = Image.new('RGBA', (4 * 260 + 160, 420), (60, 50, 80, 255))
for i, arte in enumerate(capas.values()):
    p.paste(arte.resize((240, 384), 0), (20 + i * 260, 18))
p.alpha_composite(ic.resize((128, 128), Image.LANCZOS), (1056, 140))
p.save('/tmp/previa-capas.png')
