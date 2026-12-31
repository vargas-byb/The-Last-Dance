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

Q = 24  # quadros das capas animadas (100 ms cada)

def virada(q=0):
    t = q / Q
    im = ceu((6, 8, 30), (24, 22, 66), (92, 40, 80))
    r = random.Random(1); d = ImageDraw.Draw(im)
    for i in range(70):
        a = int(130 + 120 * math.sin(math.tau * (t + i * .137)))
        d.point((r.randrange(W), r.randrange(66)), fill=(min(255, a), min(255, a), 255, 255))
    def fogos(d):
        for x, y, raio, cor, fase in ((26, 28, 21, (255, 196, 60), 0), (57, 44, 18, (255, 90, 190), .34), (33, 56, 13, (100, 205, 255), .67), (60, 17, 11, (130, 255, 180), .5)):
            p = (t + fase) % 1
            if p < .25:  # foguete subindo
                yy = 76 - (76 - y) * (p / .25)
                for k in range(7): d.point((x, yy + k * 2), fill=(255, 225, 170, 255 - k * 35))
                continue
            e = (p - .25) / .75; abre = 1 - (1 - e) ** 3; alfa = int(255 * min(1, 2 * (1 - e)))
            for i in range(20):
                ang = i * math.tau / 20
                for k in (1, .82, .64):
                    px, py = x + math.cos(ang) * raio * abre * k, y + math.sin(ang) * raio * abre * k + 7 * e * e
                    d.point((px, py), fill=cor + (int(alfa * k * k),))
    brilho(im, fogos, 2)
    d = ImageDraw.Draw(im); r = random.Random(11); predios = []; x = 0
    while x < W:  # cidade
        lw, h = r.randrange(5, 10), r.randrange(8, 26)
        d.rectangle([x, 88 - h, x + lw - 1, 88], fill=(5, 4, 16))
        if h > 20: d.line([(x + lw // 2, 88 - h - 5), (x + lw // 2, 88 - h)], fill=(5, 4, 16))
        for yy in range(91 - h, 86, 4):
            for xx in range(x + 1, x + lw - 1, 3):
                if r.random() < .3: d.point((xx, yy), fill=(255, 210, 110))
        x += lw
    ceu_ = im.crop((0, 30, W, 89))  # o rio reflete o céu e a cidade
    agua = ImageOps.flip(ceu_).resize((W, H - 89))
    agua = Image.blend(agua, Image.new('RGBA', agua.size, (10, 12, 44, 255)), .3)
    for y in range(agua.height):
        linha = agua.crop((0, y, W, y + 1))
        im.paste(linha, (round(math.sin(math.tau * (t + y / 7)) * 1.6), 89 + y))
    def ano(d):
        for i, c in enumerate('2027'):
            for p, b in enumerate(N[c]):
                if b == '1':
                    x, y = 7 + i * 17 + p % 5 * 3, 96 + p // 5 * 4
                    luz = max(0, 1 - abs(x - (t * 150 - 30)) / 12)  # reflexo passando
                    d.rectangle([x, y, x + 2, y + 3], fill=(255, int(232 - p * 4 + 23 * luz), int(130 - p * 4 + 120 * luz)))
    sombra = Image.new('RGBA', (W, H)); ano(ImageDraw.Draw(sombra))
    im.paste(Image.new('RGBA', (W, H), (20, 8, 0, 255)), (2, 2), sombra.getchannel('A'))
    brilho(im, ano)
    return im

def ultima_danca(q=0):
    t = q / Q
    im = ceu((12, 4, 30), (64, 24, 112), (22, 8, 46))
    cx, cy, R = 40, 40, 24
    for i, cor in enumerate(((255, 80, 190), (150, 100, 255), (90, 200, 255), (255, 200, 120))):
        x = 40 + 56 * math.sin(math.tau * (t + i / 4))  # luzes varrendo a pista
        l = Image.new('RGBA', (W, H)); ImageDraw.Draw(l).polygon([(cx, cy), (x - 10, H), (x + 10, H)], fill=cor + (90,))
        im.alpha_composite(l.filter(ImageFilter.GaussianBlur(3)))
    halo = Image.new('RGBA', (W, H)); ImageDraw.Draw(halo).ellipse([cx - R - 5, cy - R - 5, cx + R + 5, cy + R + 5], fill=(200, 160, 255, int(120 + 40 * math.sin(math.tau * t))))
    im.alpha_composite(halo.filter(ImageFilter.GaussianBlur(6)))
    d = ImageDraw.Draw(im)
    d.line([(cx, 0), (cx, cy - R)], fill=(233, 227, 166))
    tons = [random.Random(8 + i).uniform(-.2, .2) for i in range(12)]
    for y in range(cy - R, cy + R, 4):
        for x in range(cx - R, cx + R, 4):
            u, v = (x + 1.5 - cx) / R, (y + 1.5 - cy) / R
            if u * u + v * v > 1.04: continue
            lon = math.asin(max(-1, min(1, u / math.sqrt(max(.02, 1 - v * v)))))
            faixa = math.floor((lon / math.tau * 24 - t * 12) % 12)  # a esfera gira
            k = max(0, 1 - math.hypot(u + .4, v + .45) / 1.7) + tons[(faixa + (y // 4) * 5) % 12]
            cor = tuple(max(0, min(255, int(a + (b - a) * k))) for a, b in zip((74, 44, 130), (255, 250, 255)))
            if (faixa * 7 + y // 4) % 17 == 0: cor = (255, 140, 210)
            if (faixa * 5 + y // 4) % 19 == 3: cor = (150, 220, 255)
            d.rectangle([x, y, x + 2, y + 2], fill=cor)
    def brilhos(d):
        for i, (x, y) in enumerate(((24, 27), (60, 52), (12, 66), (68, 20), (62, 78), (13, 14))):
            s = round(5 * max(0, math.sin(math.tau * (t + i / 6))) ** 2)
            if s: estrela(d, x, y, s, (255, 244, 200))
    brilho(im, brilhos, 1)
    d = ImageDraw.Draw(im); topo = 90; passo = q * 4 // Q
    pt = lambda c, l: (cx + c * 11 * (1 + l * .3), topo + l * 4 + l * l * 1.1)
    cores = [(185, 140, 255), (255, 122, 200), (233, 227, 166), (120, 200, 255)]
    for l in range(5):
        for c in range(-5, 5):
            d.polygon([pt(c, l), pt(c + 1, l), pt(c + 1, l + 1), pt(c, l + 1)], fill=cores[(c * 3 + l + passo) % 4] if (c + l + passo) % 2 == 0 else (40, 20, 76), outline=(20, 8, 40))
    return im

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

capas = {'virada': virada(9), 'ultima-danca': ultima_danca(3),
         'atelas': atelas((0, 0, 0, 255), False), 'atelas-branca': atelas((244, 244, 246, 255), True)}

def salvar(nome, arte):
    cape = Image.new('RGBA', (64 * S, 32 * S))
    cape.paste(arte.getpixel((0, H // 2)), (0, 0, 22 * S, 17 * S))
    cape.paste(arte, (S, S)); cape.paste(ImageOps.mirror(arte), (12 * S, S))
    cape.save(out / f'{nome}.png', optimize=True)

for nome in ('atelas', 'atelas-branca'):
    salvar(nome, capas[nome])
for nome, f in (('virada', virada), ('ultima-danca', ultima_danca)):
    quadros = [f(q) for q in range(Q)]
    for q, arte in enumerate(quadros):
        salvar(f'{nome}-{q}' if q else nome, arte)
    gif = [a.convert('RGB').resize((240, 384), 0) for a in quadros]
    capas[nome] = gif

par = []
for q in range(Q):
    p = Image.new('RGB', (500, 404), (30, 24, 44))
    p.paste(capas['virada'][q], (10, 10)); p.paste(capas['ultima-danca'][q], (250, 10)); par.append(p)
par[0].save('/tmp/capas-animadas.gif', save_all=True, append_images=par[1:], duration=100, loop=0)
par[9].save('/tmp/previa-capas.png')

# logo ao lado do nome: o ícone do atelas
ic = Image.open(aqui / 'atelas.png').convert('RGBA').resize((72, 72), Image.LANCZOS)
ic.save(out / 'logo.png')

