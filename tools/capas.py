"""Gera as capas e o logo do nome: python3 tools/capas.py"""
import math, random, pathlib
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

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

def cristo(im, cx, topo, esc=.95):
    """Cristo Redentor grande, desenhado 8x maior e reduzido para o contorno ficar liso."""
    k = 8
    tam = (W * k, H * k)
    def pt(pontos): return [((cx + x * esc) * k, (topo + y * esc) * k) for x, y in pontos]
    def curva(a, b, c): return [tuple((1 - t) ** 2 * a[i] + 2 * t * (1 - t) * b[i] + t * t * c[i] for i in (0, 1)) for t in (j / 12 for j in range(13))]
    # metade direita; a esquerda é o espelho
    manto = [(0, 9), (3, 10), (8, 11.5), (30, 12.5), (33.5, 13), (36, 15), (35, 17.5), (31, 17), (29, 18.5)] \
        + curva((29, 18.5), (15, 20), (11, 33)) + [(8.5, 36), (8, 44)] + curva((8, 44), (8, 54), (11, 64)) + [(0, 65)]
    corpo = Image.new('L', tam); m = ImageDraw.Draw(corpo)
    for s in (1, -1):
        m.polygon(pt([(s * x, y) for x, y in manto]), fill=255)
    m.ellipse(pt([(-4.6, 0), (4.6, 12)]), fill=255)  # cabelo e cabeça
    pedra = ceu_px(tam, (228, 232, 240), (150, 158, 182), topo * k, (topo + 66 * esc) * k)
    d = ImageDraw.Draw(pedra)
    def linha(pontos, cor=(112, 120, 148), lado=(1, -1), g=.8):
        for s in lado: d.line(pt([(s * x, y) for x, y in pontos]), fill=cor, width=int(g * k * esc), joint='curve')
    linha(curva((31, 15), (16, 14), (7, 19)))           # dobra de cima da manga
    linha(curva((27, 17.5), (15, 18), (9, 31)))         # caimento da manga
    linha(curva((8, 13), (6, 24), (0, 27)), g=1)        # gola do manto
    for x in (2, 5.2):
        linha(curva((x * .5, 34), (x, 48), (x * 1.5, 63)))
    linha([(7.5, 36), (-7.5, 39)], lado=(1,), g=1)      # faixa da cintura
    d.ellipse(pt([(-3, 2), (3, 10.5)]), fill=(214, 216, 224))   # rosto
    d.polygon(pt([(-2.6, 8), (0, 9), (2.6, 8), (0, 13)]), fill=(150, 156, 180))  # barba
    linha([(.6, 4.6), (2.2, 4.6)], g=.9); linha([(0, 4.5), (0, 7.3)], lado=(1,), g=.6)
    sombra = Image.new('RGBA', tam); ImageDraw.Draw(sombra).rectangle(pt([(1.5, -2), (40, 70)]), fill=(20, 24, 60, 70))
    pedra.alpha_composite(sombra.filter(ImageFilter.GaussianBlur(2 * k)))
    d = ImageDraw.Draw(pedra)
    l = Image.new('RGBA', tam); l.paste(pedra, (0, 0), corpo)
    b = ImageDraw.Draw(l)  # pedestal
    b.polygon(pt([(-10, 65), (10, 65), (11, 74), (-11, 74)]), fill=(106, 108, 130))
    b.rectangle(pt([(-12, 64), (12, 66)]), fill=(150, 154, 176))
    b.rectangle(pt([(-13, 74), (13, 77)]), fill=(84, 86, 108))
    pequeno = l.resize((W, H), Image.LANCZOS)
    contorno = pequeno.getchannel('A').point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(3))
    im.paste(Image.new('RGBA', (W, H), (8, 10, 30, 255)), (0, 0), contorno)
    im.alpha_composite(pequeno)

def ceu_px(tam, a, b, y0, y1):
    g = Image.new('RGBA', tam); d = ImageDraw.Draw(g)
    for y in range(tam[1]):
        f = max(0, min(1, (y - y0) / (y1 - y0)))
        d.line([(0, y), (tam[0], y)], fill=tuple(int(p + (q - p) * f) for p, q in zip(a, b)) + (255,))
    return g

def reveillon(q=0):
    t = q / Q
    im = ceu((4, 8, 34), (16, 32, 80), (70, 66, 122))
    r = random.Random(5); d = ImageDraw.Draw(im)
    for i in range(55):
        d.point((r.randrange(W), r.randrange(84)), fill=(150 + int(100 * math.sin(math.tau * (t + i * .21))), 190, 255, 255))
    def fogos(d):
        for x, y, raio, cor, fase in ((40, 36, 37, (255, 208, 80), 0), (15, 24, 17, (90, 230, 200), .4), (65, 22, 18, (255, 120, 140), .7), (68, 66, 13, (255, 255, 255), .25), (11, 68, 12, (170, 150, 255), .55)):
            p = (t + fase) % 1
            if p < .15:
                yy = 90 - (90 - y) * (p / .15)
                for k in range(8): d.point((x, yy + k * 2), fill=(255, 225, 170, 255 - k * 30))
                continue
            e = (p - .15) / .85; abre = .35 + .65 * (1 - (1 - e) ** 3); alfa = int(255 * min(1, 2 * (1 - e)))
            for i in range(28):
                ang = i * math.tau / 28
                for j in range(7):
                    k = 1 - j * .07
                    d.point((x + math.cos(ang) * raio * abre * k, y + math.sin(ang) * raio * abre * k + 12 * e * e * k * k), fill=cor + (max(0, alfa - j * 34),))
    brilho(im, fogos, 2)
    mar = 90
    # o mar reflete o céu, os fogos e o Cristo, com ondas andando
    ref = ImageOps.flip(im.crop((0, mar - (H - mar), W, mar)))
    ref = Image.blend(ref, Image.new('RGBA', ref.size, (6, 28, 66, 255)), .4)
    for y in range(ref.height):
        dx = round(math.sin(math.tau * (t + y / 7)) * (1 + y / 14))
        linha = ref.crop((0, y, W, y + 1))
        for volta in (-W, W, 0):
            im.paste(linha, (dx + volta, mar + y))
    d = ImageDraw.Draw(im)
    d.line([(0, mar), (W, mar)], fill=(96, 120, 180))
    r = random.Random(9)
    for i in range(34):  # cristas das ondas
        y = mar + 3 + i; x = (r.randrange(W) + q * W // Q * (1 + i % 2)) % W
        if i % 3 == 0 or y > H - 1: continue
        d.line([(x, y), (x + 2 + i // 8, y)], fill=(120, 160, 220))
    vai = math.sin(math.tau * t) * 3  # a espuma sobe e desce na areia
    beira = [(x, 114 + round(vai + math.sin(x / 9 + math.tau * t) * 1.5)) for x in range(W + 1)]
    d.polygon([(x, y - 1) for x, y in beira] + [(W, H), (0, H)], fill=(146, 122, 96))  # areia molhada
    seca = [(x, 119 + round(math.sin(x / 13) * 2)) for x in range(W + 1)]
    d.polygon([(x, max(y, b[1] - 1)) for (x, y), b in zip(seca, beira)] + [(W, H), (0, H)], fill=(186, 160, 122))
    r = random.Random(3)
    for _ in range(45):
        d.point((r.randrange(W), r.randrange(122, H)), fill=(150, 126, 96))
    d.line(beira, fill=(232, 242, 255), width=2)
    return im

def jesus(im, cx, topo):
    k = 8
    l = Image.new('RGBA', (W * k, H * k)); d = ImageDraw.Draw(l)
    pt = lambda p: [((cx + x) * k, (topo + y) * k) for x, y in p]
    P = lambda p, cor: d.polygon(pt(p), fill=cor)
    E = lambda a, b, c_, e, cor: d.ellipse(pt([(a, b), (c_, e)]), fill=cor)
    L = lambda p, cor, g: d.line(pt(p), fill=cor, width=int(g * k), joint='curve')
    ouro, cabelo, pele, tunica, dobra, manto = (255, 224, 130), (92, 56, 36), (226, 172, 130), (248, 244, 234), (196, 188, 186), (170, 40, 52)
    d.ellipse(pt([(-13, -6), (13, 20)]), outline=ouro, width=k * 2)  # auréola
    E(-9, 0, 9, 20, cabelo); P([(-9, 10), (9, 10), (12, 28), (-12, 28)], cabelo)
    for s in (1, -1):
        e = lambda p, cor: P([(s * x, y) for x, y in p], cor)
        e([(0, 24), (9, 25), (28, 32), (33, 33), (31, 42), (22, 43), (12, 40), (11, 50), (16, 84), (0, 84)], tunica)
        e([(28, 33), (33, 32), (37, 31), (38, 34), (35, 39), (30, 40)], pele)  # mão aberta
        L([(s * 9, 30), (s * 24, 38)], dobra, 1); L([(s * 4, 52), (s * 8, 82)], dobra, 1)
    P([(-10, 25), (-4, 24), (13, 52), (12, 62), (6, 56)], manto)  # faixa no ombro
    P([(-12, 49), (12, 49), (12, 53), (-12, 53)], manto); P([(5, 53), (12, 53), (15, 80), (8, 76)], manto)
    E(-6, 4, 6, 21, pele)  # rosto
    P([(-6, 9), (-5, 5), (0, 3), (5, 5), (6, 9), (1, 6), (0, 7), (-1, 6)], cabelo)
    P([(-6, 14), (-3, 17), (0, 16), (3, 17), (6, 14), (4, 22), (0, 25), (-4, 22)], cabelo)  # barba
    for s in (1, -1):
        E(s * 2.6 - 1, 11, s * 2.6 + 1, 13, (60, 36, 28)); L([(s * 1.2, 9.8), (s * 4.2, 9.6)], cabelo, .8)
    L([(0, 12), (0, 15.5)], (190, 132, 100), .8); L([(-1.8, 18.3), (0, 18.9), (1.8, 18.3)], (190, 110, 96), .8)
    pequeno = l.resize((W, H), Image.LANCZOS)
    im.paste(Image.new('RGBA', (W, H), (48, 20, 40, 255)), (0, 0), pequeno.getchannel('A').point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MaxFilter(3)))
    im.alpha_composite(pequeno)

def redentor(q=0):
    t = q / Q
    im = ceu((22, 14, 62), (104, 42, 112), (240, 118, 90), (255, 206, 120))
    sol = (40, 46)
    def raios(d):  # o primeiro sol do ano, com raios girando
        for i in range(14):
            a = (i + t) * math.tau / 14
            d.polygon([sol, (40 + math.cos(a - .09) * 120, 46 + math.sin(a - .09) * 120), (40 + math.cos(a + .09) * 120, 46 + math.sin(a + .09) * 120)], fill=(255, 224, 150, 60))
        d.ellipse([22, 28, 58, 64], fill=(255, 232, 170, 150))
    brilho(im, raios, 2)
    jesus(im, 40, 30)
    for i, (y, cor) in enumerate(((100, (214, 130, 150)), (108, (240, 170, 160)), (118, (255, 218, 200)))):  # nuvens passando
        l = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(l); r = random.Random(20 + i)
        for j in range(9):
            x, raio = (j * 14 + r.randrange(6) + (t * 14 if i % 2 else -t * 14)) % 126 - 23, r.randrange(8, 13)
            d.ellipse([x - raio, y - raio // 2, x + raio, y + raio], fill=cor + (255,))
        d.rectangle([0, y + 5, W, H], fill=cor + (255,))
        im.alpha_composite(l.filter(ImageFilter.GaussianBlur(.7)))
    brilho(im, lambda d: [estrela(d, x, y, round(3 * max(0, math.sin(math.tau * (t + k / 5)))), (255, 240, 200)) for k, (x, y) in enumerate(((10, 14), (68, 10), (56, 22), (18, 30), (70, 40)))], 1)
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

def byb(q=0):
    t = q / Q
    im = Image.new('RGBA', (W, H), (0, 0, 0, 255))
    logo = Image.open(aqui / 'byb.png').convert('RGBA')
    logo = logo.resize((66, round(66 * logo.height / logo.width)), Image.LANCZOS)
    a = logo.getchannel('A')
    r, g, b, _ = logo.split()
    ponto = ImageChops.subtract(b, r).point(lambda v: 255 if v > 12 else 0)
    letras = logo.copy(); letras.putalpha(ImageChops.subtract(a, ponto))
    pingo = logo.copy(); pingo.putalpha(ImageChops.multiply(a, ponto))
    luz = Image.new('L', logo.size); x = t * 160 - 40  # reflexo azul atravessando as letras
    ImageDraw.Draw(luz).polygon([(x, 0), (x + 10, 0), (x - 4, logo.height), (x - 14, logo.height)], fill=255)
    letras.paste((143, 176, 214, 255), (0, 0), ImageChops.multiply(luz.filter(ImageFilter.GaussianBlur(2)), letras.getchannel('A')))
    pos = ((W - logo.width) // 2, (H - logo.height) // 2)
    pulo = round(6 * math.sin(math.pi * max(0, (t - .6) / .4)))  # o ponto pula
    im.alpha_composite(letras, pos); im.alpha_composite(pingo, (pos[0], pos[1] - pulo))
    return im

# coroa desenhada à mão: metade esquerda, # branco, + cinza-claro, - cinza, . vazio
COROA = """
..............##
.............###
.............###
..............+#
..##.........++#
.####........++#
.####.......++##
..+#........++##
..+##......++###
..+###....++####
..+####..++#####
..+#####++######
..+###########..
..+##########...
..+###########..
................
..##############
..###..####..###
..##....##....##
..###..####..###
..##############
..++++++++++++++
"""

def coroa(q=0):
    t = q / Q
    sobe = round(math.sin(math.tau * t))  # a coroa flutua
    g = Image.new('RGBA', (40, 64), (0, 0, 0, 255)); d = ImageDraw.Draw(g)
    branco, claro, cinza = (255, 255, 255, 255), (198, 200, 206, 255), (126, 128, 136, 255)
    for caixa, cor in (((1, 1, 38, 62), branco), ((3, 3, 36, 60), cinza)):
        d.rectangle(caixa, outline=cor)
    for x, y in ((1, 1), (38, 1), (1, 62), (38, 62)):  # cantos recortados
        d.point((x, y), fill=(0, 0, 0, 255))
    for x, y in ((3, 3), (36, 3), (3, 60), (36, 60)):
        d.rectangle([x - (x > 20), y - (y > 30), x + (x < 20), y + (y < 30)], fill=claro)
    for y, s in ((11, -1), (52, 1)):  # filetes com losango
        d.line([(8, y), (15, y)], fill=claro); d.line([(24, y), (31, y)], fill=claro)
        d.polygon([(19, y - 2), (20, y - 2), (22, y), (20, y + 2), (19, y + 2), (17, y)], fill=branco)
        d.line([(12, y + 3 * s), (27, y + 3 * s)], fill=cinza)
    tom = {'#': branco, '+': claro, '-': cinza}
    for j, linha in enumerate(COROA.split()):
        for i, c in enumerate(linha + linha[::-1]):
            if c in tom: g.putpixel((4 + i, 21 + sobe + j), tom[c])
    volta = [(x, 3) for x in range(3, 37)] + [(36, y) for y in range(4, 61)] + [(x, 60) for x in range(35, 2, -1)] + [(3, y) for y in range(59, 3, -1)]
    for inicio in (0, len(volta) // 2):  # duas luzes correndo pela moldura
        for n in range(12):
            g.putpixel(volta[(inicio + round(t * len(volta) / 2) - n) % len(volta)], branco if n < 6 else claro)
    im = g.resize((W, H), Image.NEAREST); d = ImageDraw.Draw(im)
    for n, (x, y) in enumerate(((11, 52), (40, 40), (68, 52))):  # brilho nas pontas
        r = round(7 * max(0, math.sin(math.tau * (t + n / 3))) ** 3)
        if r: estrela(d, x, y + 2 * sobe, r, branco)
    return im

capas = {'virada': virada(9), 'ultima-danca': ultima_danca(3), 'reveillon': reveillon(12), 'redentor': redentor(0),
         'atelas': atelas((0, 0, 0, 255), False), 'atelas-branca': atelas((244, 244, 246, 255), True),
         'byb': byb(), 'coroa': coroa()}

def salvar(nome, arte):
    cape = Image.new('RGBA', (64 * S, 32 * S))
    cape.paste(arte.getpixel((0, H // 2)), (0, 0, 22 * S, 17 * S))
    cape.paste(arte, (S, S)); cape.paste(ImageOps.mirror(arte), (12 * S, S))
    cape.save(out / f'{nome}.png', optimize=True)

for nome in ('atelas', 'atelas-branca'):
    salvar(nome, capas[nome])
for nome, f in (('virada', virada), ('ultima-danca', ultima_danca), ('reveillon', reveillon), ('redentor', redentor), ('byb', byb), ('coroa', coroa)):
    quadros = [f(q) for q in range(Q)]
    for q, arte in enumerate(quadros):
        salvar(f'{nome}-{q}' if q else nome, arte)
    gif = [a.convert('RGB').resize((240, 384), 0) for a in quadros]
    capas[nome] = gif

par = []
for q in range(Q):
    p = Image.new('RGB', (500, 404), (30, 24, 44))
    p.paste(capas['reveillon'][q], (10, 10)); p.paste(capas['redentor'][q], (250, 10)); par.append(p)
par[0].save('/tmp/capas-animadas.gif', save_all=True, append_images=par[1:], duration=100, loop=0)
par[9].save('/tmp/previa-capas.png')

excl = []
for q in range(Q):
    p = Image.new('RGB', (500, 404), (58, 62, 72))
    p.paste(capas['byb'][q], (8, 10)); p.paste(capas['coroa'][q], (252, 10)); excl.append(p)
excl[0].save('/tmp/capas-exclusivas.gif', save_all=True, append_images=excl[1:], duration=100, loop=0)
excl[6].save('/tmp/capas-exclusivas-quadro.png')

# logo ao lado do nome: o ícone do atelas
ic = Image.open(aqui / 'atelas.png').convert('RGBA').resize((72, 72), Image.LANCZOS)
ic.save(out / 'logo.png')

