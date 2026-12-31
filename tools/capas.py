"""Gera as capas e o logo do nome: python3 tools/capas.py"""
import math, random, pathlib
from PIL import Image, ImageDraw

out = pathlib.Path(__file__).resolve().parent.parent / 'src/cosmeticos'
out.mkdir(exist_ok=True)
W, H = 40, 64  # face de fora da capa, em pixels da arte
# 3x5: só os dígitos usados
N = {'2': '111001111100111', '0': '111101101101111', '7': '111001010010010'}

def ceu(top, bottom):
    im = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(im)
    for y in range(H):
        d.line([(0, y), (W, y)], fill=tuple(int(a + (b - a) * y / H) for a, b in zip(top, bottom)) + (255,))
    return im, d

def estrelas(d, cor, n, seed):
    r = random.Random(seed)
    for _ in range(n):
        d.point((r.randrange(W), r.randrange(H)), fill=cor)

def fogo(d, x, y, raio, cor):
    for i in range(12):
        a = i * math.pi / 6
        for k in (.45, .72, 1):
            d.point((round(x + math.cos(a) * raio * k), round(y + math.sin(a) * raio * k)), fill=cor if k < 1 else (255, 255, 255))
    d.point((x, y), fill=(255, 255, 255))

def virada():
    im, d = ceu((8, 12, 40), (28, 30, 78))
    estrelas(d, (150, 160, 220), 45, 1)
    fogo(d, 13, 13, 10, (255, 208, 70)); fogo(d, 29, 25, 9, (255, 170, 40)); fogo(d, 12, 35, 7, (255, 236, 150))
    for i, c in enumerate('2027'):
        for p, b in enumerate(N[c]):
            if b == '1':
                x, y = 5 + i * 8 + p % 3 * 2, 48 + p // 3 * 2
                d.rectangle([x + 1, y + 1, x + 2, y + 2], fill=(90, 60, 0))
                d.rectangle([x, y, x + 1, y + 1], fill=(255, 214, 80))
    return im

def ultima_danca():
    im, d = ceu((58, 26, 100), (20, 10, 40))
    for x in (2, 14, 27, 38):
        l = Image.new('RGBA', (W, H)); ImageDraw.Draw(l).polygon([(20, 18), (x - 5, H), (x + 5, H)], fill=(255, 122, 200, 55)); im.alpha_composite(l)
    d = ImageDraw.Draw(im)
    d.line([(20, 0), (20, 8)], fill=(233, 227, 166))
    for y in range(-11, 12, 3):
        for x in range(-11, 12, 3):
            if x * x + y * y <= 130:
                k = max(0, 1 - math.hypot(x + 5, y + 5) / 18)
                d.rectangle([20 + x - 1, 20 + y - 1, 20 + x, 20 + y], fill=(int(120 + 135 * k), int(90 + 160 * k), int(180 + 75 * k)))
    estrelas(d, (233, 227, 166), 25, 2)
    for y in range(52, 64, 4):
        for x in range(0, W, 4):
            d.rectangle([x, y, x + 3, y + 3], fill=(185, 140, 255) if (x // 4 + y // 4) % 2 else (60, 36, 100))
    return im

def eclipse():
    im, d = ceu((3, 30, 18), (6, 70, 40))
    estrelas(d, (180, 255, 210), 40, 3)
    d.ellipse([8, 12, 32, 36], fill=(125, 255, 176))
    d.ellipse([14, 8, 37, 31], fill=im.getpixel((2, 18)))
    r = random.Random(4)
    for x in range(0, W, 5):
        h = r.randrange(8, 17)
        d.polygon([(x - 3, H), (x + 2, H - h), (x + 7, H)], fill=(1, 14, 8))
    return im

S = 4  # pixels da arte por pixel da textura do jogo
for nome, arte in (('virada', virada()), ('ultima-danca', ultima_danca()), ('eclipse', eclipse())):
    cape = Image.new('RGBA', (64 * S, 32 * S))
    borda = arte.getpixel((0, H // 2))
    cape.paste(borda, (0, 0, 22 * S, 17 * S))
    cape.paste(arte, (1 * S, 1 * S))
    cape.paste(arte.transpose(0), (12 * S, 1 * S))
    cape.save(out / f'{nome}.png')

# logo ao lado do nome: hexágono roxo com lua
ic = Image.new('RGBA', (16, 16)); d = ImageDraw.Draw(ic)
d.polygon([(8, 0), (15, 4), (15, 12), (8, 15), (1, 12), (1, 4)], fill=(139, 92, 246))
d.ellipse([4, 3, 12, 11], fill=(246, 241, 255)); d.ellipse([7, 2, 14, 9], fill=(139, 92, 246))
d.line([(4, 12), (11, 12)], fill=(233, 227, 166))
ic.save(out / 'logo.png')

# prévia para conferir
p = Image.new('RGBA', (3 * 260 + 160, 420), (20, 14, 32, 255))
for i, n in enumerate(('virada', 'ultima-danca', 'eclipse')):
    face = Image.open(out / f'{n}.png').crop((S, S, 11 * S, 17 * S)).resize((240, 384), 0)
    p.paste(face, (20 + i * 260, 18))
p.alpha_composite(ic.resize((128, 128), 0), (800, 140))
p.save('/tmp/previa-capas.png')
