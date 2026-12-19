"""Shared geometry rules for the concept classifier and element statistics."""
MEDIA = {'IMAGE', 'PICTOGRAM', 'MAP', 'VIDEO'}
CONTROLS = {'TEXT_INPUT', 'RADIO_BUTTON', 'CHECKBOX', 'SLIDER', 'SWITCH'}
TILES = {'IMAGE', 'LIST_ITEM', 'PICTOGRAM', 'BUTTON'}


def structure_from_boxes(items):
    """Infer a silhouette from relative geometry in a 1000 x 1000 canvas."""
    tiles, rows = [], []
    inputs = focal = 0
    for kind, left, right, top, bottom in items:
        x, y = int(left), int(top)
        w, h = int(right)-x, int(bottom)-y
        if w < 20 or h < 10:
            continue
        if kind in MEDIA and w*h >= 148000:
            return 'folio'
        if kind in TILES and 115 <= w <= 530 and h >= 65 and 75 < y < 860:
            tiles.append((kind, x, y, w, h))
        if kind in {'LIST_ITEM', 'BUTTON'} and w >= 620 and h >= 32:
            rows.append(y)
        if kind in CONTROLS:
            inputs += 1
        if kind == 'BUTTON' and w >= 350 and h >= 50 and 150 <= y <= 860:
            focal += 1

    # Two separated rows of horizontally aligned siblings. Require similar
    # dimensions and exclude nested descriptions of the same image.
    bands = []
    for i, (kind, x, y, w, h) in enumerate(tiles):
        for other, left, top, width, height in tiles[i+1:]:
            if (kind == other and abs(top-y) <= 28 and abs(left-x) >= min(w, width)*.9
                    and abs(w-width) <= .3*w and abs(h-height) <= .3*h):
                if any(abs(y-first) >= 65 for first in bands):
                    return 'grid'
                bands.append(y)
                break
    # Deduplicate nested annotations at the same vertical position.
    steps = []
    for y in sorted(rows):
        if not steps or y-steps[-1] >= 30:
            steps.append(y)
    if len(steps) >= 3 and inputs < 3:
        return 'story'
    if inputs or (focal and len(steps) <= 2):
        return 'pulse'
    return None
