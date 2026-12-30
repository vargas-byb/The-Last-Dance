"""Gera hotbar, inventário e baú de cada tema: python3 tools/hud.py (precisa de pillow)."""
import pathlib
from PIL import Image, ImageDraw

out = pathlib.Path(__file__).resolve().parent.parent / 'src/tela'
T = {  # painel, borda, slot, borda do slot, destaque, faixa dos títulos (o texto do jogo é cinza escuro)
    'lastdance': ('#1a1129', '#e9e3a6', '#2e2147', '#5b4488', '#e9e3a6', '#cdbdf0'),
    'dark': ('#101010', '#8a8a92', '#232327', '#4a4a52', '#ffffff', '#c8c8ce'),
    'light': ('#ececf0', '#141417', '#c9c9d1', '#8a8a94', '#141417', '#ececf0'),
}

def canvas(w, h):
    img = Image.new('RGBA', (w, h))
    return img, ImageDraw.Draw(img)

for t, (panel, edge, slot, line, main, label) in T.items():
    def box(d, x, y, w=18, h=18, fill=slot, border=line):
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=fill, outline=border)

    def window(d, w, h):
        d.rounded_rectangle([0, 0, w - 1, h - 1], 4, fill=panel, outline=edge)

    def rows(d, y, n):
        for r in range(n):
            for c in range(9): box(d, 7 + 18 * c, y + 18 * r)

    def save(img, name):
        path = out / t / 'gui' / name
        path.parent.mkdir(parents=True, exist_ok=True)
        img.save(path, optimize=True)

    img, d = canvas(182, 22)
    box(d, 0, 0, 182, 22, panel, edge)
    for c in range(9): box(d, 2 + 20 * c, 2, 18, 18)
    save(img, 'sprites/hud/hotbar.png')

    img, d = canvas(24, 23)
    d.rectangle([0, 0, 23, 22], outline=main, width=2)
    save(img, 'sprites/hud/hotbar_selection.png')

    for side, x in (('left', 0), ('right', 7)):
        img, d = canvas(29, 24)
        box(d, x, 1, 22, 22, panel, edge); box(d, x + 2, 3)
        save(img, f'sprites/hud/hotbar_offhand_{side}.png')

    img, d = canvas(256, 256)
    window(d, 176, 166)
    for i in range(4): box(d, 7, 7 + 18 * i)
    box(d, 25, 7, 51, 72, '#000000', line)  # onde o jogo desenha o seu personagem
    box(d, 76, 61)
    d.rounded_rectangle([94, 4, 168, 15], 2, fill=label)
    for x in (97, 115):
        for y in (17, 35): box(d, x, y)
    d.polygon([(135, 33), (144, 33), (144, 29), (151, 35), (144, 42), (144, 38), (135, 38)], fill=main)
    box(d, 153, 27, border=main)
    rows(d, 83, 3); rows(d, 141, 1)
    save(img, 'container/inventory.png')

    # Baú: o jogo recorta o topo (até 6 linhas) e cola a parte de baixo, que começa em y=126.
    img, d = canvas(256, 256)
    window(d, 176, 222)
    d.rounded_rectangle([5, 4, 170, 15], 2, fill=label)
    rows(d, 17, 6)
    d.rounded_rectangle([5, 126, 170, 137], 2, fill=label)
    rows(d, 139, 3); rows(d, 197, 1)
    save(img, 'container/generic_54.png')
