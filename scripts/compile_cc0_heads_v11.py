"""
compile_cc0_heads_v11.py
Compiles downloaded CC0 1.0 MakeHuman/MPFB2 base.obj + macrodetails + FACS expression
targets + high-poly eyes into ultra-fast, GPU-ready binary glTF 2.0 (.glb) human head
packages with:
  - Real artist-sculpted MakeHuman hm08 head + neck + ears + nostrils + eyelids + lips
  - 12 baked GPU morph targets (blinkL, blinkR, eyeWide, squint, browDown, browInnerUp,
    browUp, mouthOpen, smile, frown, mouthWide, mouthPucker)
  - 1024x1024 3D-projected photographic-grade UV skin PBR sets (Albedo + Sobel Tangent
    Normal + Spatially Varying Roughness) with Laplacian curvature AO, 3-zone dermatology,
    melanin/hemoglobin mottling, pores, lip micro-wrinkles, brushed individual eyebrow
    hairs, lash tightline, subtle hairline fade, and follicle-level beard stubble!
  - High-poly MakeHuman eyeballs + real photographic eye textures (brown / steel-blue / dark)
  - Built-in upper teeth, lower teeth (jaw-linked morph!), and tongue (jaw-linked morph!)
  - Scalp-conforming textured layered adult male hair mesh (with toggleable visibility)
"""
import gzip
import json
import math
import os
import struct
import sys
import numpy as np
from PIL import Image, ImageFilter

SCALE = 0.102  # MakeHuman decimeters -> meters (~1.78 m adult male!)

MORPH_SPECS = [
    ('blinkL',      [('expr_eye_l_close.target.gz', 1.0)]),
    ('blinkR',      [('expr_eye_r_close.target.gz', 1.0)]),
    ('eyeWide',     [('expr_eye_l_wide.target.gz', 1.0), ('expr_eye_r_wide.target.gz', 1.0)]),
    ('squint',      [('expr_eye_l_slit.target.gz', 1.0), ('expr_eye_r_slit.target.gz', 1.0), ('expr_nose_comp.target.gz', 0.35)]),
    ('browDown',    [('expr_brow_l_down.target.gz', 1.0), ('expr_brow_r_down.target.gz', 1.0)]),
    ('browInnerUp', [('expr_brow_l_inup.target.gz', 1.0), ('expr_brow_r_inup.target.gz', 1.0)]),
    ('browUp',      [('expr_brow_l_up.target.gz', 1.0), ('expr_brow_r_up.target.gz', 1.0)]),
    ('mouthOpen',   [('expr_mouth_open.target.gz', 1.0)]),
    ('smile',       [('expr_mouth_smile.target.gz', 1.0)]),
    ('frown',       [('expr_mouth_frown.target.gz', 1.0)]),
    ('mouthWide',   [('expr_mouth_wide.target.gz', 0.9), ('expr_mouth_upret.target.gz', 0.45)]),
    ('mouthPucker', [('expr_mouth_pucker.target.gz', 0.9)]),
]

CHARACTER_PROFILES = [
    {
        'id': 'alex',
        'macros': [('macro_caucasian_male_young.target.gz', 1.0)],
        'skin_rgb': (218, 174, 146),
        'warm_rgb': (196, 120, 100),
        'cool_rgb': (168, 146, 132),
        'lip_rgb':  (164, 102, 92),
        'ao_rgb':   (112, 68, 52),
        'hair_rgb': (52, 38, 28),
        'brow_rgb': (48, 35, 26),
        'stubble':  0.22,  # subtle natural adult male shadow (NOT baby doll!)
        'freckles': 0.28,
        'eye_tex':  'eye_blue.jpg',
        'seed':     101,
    },
    {
        'id': 'ranger',
        'macros': [('macro_caucasian_male_young.target.gz', 0.72), ('macro_caucasian_male_old.target.gz', 0.28)],
        'skin_rgb': (204, 156, 124),
        'warm_rgb': (184, 108, 86),
        'cool_rgb': (152, 130, 114),
        'lip_rgb':  (150, 92, 82),
        'ao_rgb':   (98, 58, 42),
        'hair_rgb': (42, 34, 28),
        'brow_rgb': (38, 30, 25),
        'stubble':  0.64,  # mature weathered 5-o'clock rescue instructor stubble!
        'freckles': 0.36,
        'eye_tex':  'eye_brown.jpg',
        'seed':     202,
    },
    {
        'id': 'marcus',
        'macros': [('macro_african_male_young.target.gz', 1.0)],
        'skin_rgb': (118, 79, 58),
        'warm_rgb': (108, 62, 46),
        'cool_rgb': (84, 62, 50),
        'lip_rgb':  (94, 58, 52),
        'ao_rgb':   (42, 24, 16),
        'hair_rgb': (22, 18, 16),
        'brow_rgb': (22, 18, 16),
        'stubble':  0.42,
        'freckles': 0.14,
        'eye_tex':  'eye_dark.jpg',
        'seed':     303,
    },
]


def parse_obj(path):
    vs, vts, fs = [], [], []
    with open(path, 'r', encoding='utf-8', errors='ignore') as f:
        for line in f:
            if line.startswith('v '):
                q = line.split()
                vs.append([float(q[1]), float(q[2]), float(q[3])])
            elif line.startswith('vt '):
                q = line.split()
                vts.append([float(q[1]), float(q[2])])
            elif line.startswith('f '):
                toks = line.split()[1:]
                fv = []
                for t in toks:
                    sub = t.split('/')
                    vi = int(sub[0]) - 1
                    ti = int(sub[1]) - 1 if len(sub) > 1 and sub[1] else -1
                    fv.append((vi, ti))
                fs.append(fv)
    return np.array(vs, dtype=np.float32), np.array(vts, dtype=np.float32), fs


def load_target_gz(path, n_verts):
    d = np.zeros((n_verts, 3), dtype=np.float32)
    with gzip.open(path, 'rt', encoding='utf-8', errors='ignore') as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith('#'):
                continue
            q = line.split()
            if len(q) >= 4:
                idx = int(q[0])
                if idx < n_verts:
                    d[idx, 0] = float(q[1])
                    d[idx, 1] = float(q[2])
                    d[idx, 2] = float(q[3])
    return d


def expand_vg(vg, name):
    out = []
    for a, b in vg[name]:
        out.extend(range(a, b + 1))
    return out


def compute_smooth_normals(pos, tris):
    n = np.zeros_like(pos, dtype=np.float64)
    v0 = pos[tris[:, 0]].astype(np.float64)
    v1 = pos[tris[:, 1]].astype(np.float64)
    v2 = pos[tris[:, 2]].astype(np.float64)
    fn = np.cross(v1 - v0, v2 - v0)
    np.add.at(n, tris[:, 0], fn)
    np.add.at(n, tris[:, 1], fn)
    np.add.at(n, tris[:, 2], fn)
    lens = np.linalg.norm(n, axis=1, keepdims=True)
    n /= np.maximum(lens, 1e-12)
    return n.astype(np.float32)


def compute_vertex_concavity(pos, tris, normals):
    """Laplacian mean-curvature concavity -> real baked AO inside nostrils, ears, eyelids, lips!"""
    n_v = len(pos)
    acc = np.zeros_like(pos, dtype=np.float64)
    cnt = np.zeros(n_v, dtype=np.float64)
    for a, b in ((0, 1), (1, 2), (2, 0)):
        i0, i1 = tris[:, a], tris[:, b]
        np.add.at(acc, i0, pos[i1])
        np.add.at(acc, i1, pos[i0])
        np.add.at(cnt, i0, 1.0)
        np.add.at(cnt, i1, 1.0)
    avg = acc / np.maximum(cnt[:, None], 1.0)
    # Positive when neighbors sit IN FRONT of vertex along normal (concave crease!)
    lap = np.sum((avg - pos) * normals, axis=1)
    # 2 smooth diffusion passes for organic studio AO softness
    for _ in range(2):
        la = np.zeros(n_v, dtype=np.float64)
        for a, b in ((0, 1), (1, 2), (2, 0)):
            i0, i1 = tris[:, a], tris[:, b]
            np.add.at(la, i0, lap[i1])
            np.add.at(la, i1, lap[i0])
        lap = 0.55 * lap + 0.45 * (la / np.maximum(cnt, 1.0))
    return lap.astype(np.float32)


def make_value_noise(sz, grid, rng):
    small = rng.random((grid, grid), dtype=np.float32)
    im = Image.fromarray((small * 255).astype(np.uint8), 'L').resize((sz, sz), Image.BICUBIC)
    return np.asarray(im, dtype=np.float32) / 255.0


def rasterize_xyz_maps(pos_dm, norms, conc, uvs, tris, sz=1024):
    """Vectorized scanline-bbox barycentric rasterizer: gives every UV texel exact 3D (x,y,z), normal & AO!"""
    xyz_map = np.zeros((sz, sz, 3), dtype=np.float32)
    nrm_map = np.zeros((sz, sz, 3), dtype=np.float32)
    ao_map = np.zeros((sz, sz), dtype=np.float32)
    cov = np.zeros((sz, sz), dtype=np.uint8)

    u_px = uvs[:, 0] * (sz - 1)
    v_px = (1.0 - uvs[:, 1]) * (sz - 1)  # top-left image convention matching glTF v = 1 - v_obj!

    for t in tris:
        i0, i1, i2 = int(t[0]), int(t[1]), int(t[2])
        x0, y0 = u_px[i0], v_px[i0]
        x1, y1 = u_px[i1], v_px[i1]
        x2, y2 = u_px[i2], v_px[i2]
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-6:
            continue
        minx = max(0, int(math.floor(min(x0, x1, x2))) - 1)
        maxx = min(sz - 1, int(math.ceil(max(x0, x1, x2))) + 1)
        miny = max(0, int(math.floor(min(y0, y1, y2))) - 1)
        maxy = min(sz - 1, int(math.ceil(max(y0, y1, y2))) + 1)
        if minx > maxx or miny > maxy:
            continue
        xs = np.arange(minx, maxx + 1, dtype=np.float32)[None, :]
        ys = np.arange(miny, maxy + 1, dtype=np.float32)[:, None]
        w0 = ((y1 - y2) * (xs - x2) + (x2 - x1) * (ys - y2)) / denom
        w1 = ((y2 - y0) * (xs - x2) + (x0 - x2) * (ys - y2)) / denom
        w2 = 1.0 - w0 - w1
        mask = (w0 >= -0.02) & (w1 >= -0.02) & (w2 >= -0.02)
        if not np.any(mask):
            continue
        sub_y, sub_x = np.nonzero(mask)
        gy, gx = miny + sub_y, minx + sub_x
        a0, a1, a2 = w0[mask], w1[mask], w2[mask]
        xyz_map[gy, gx] = a0[:, None] * pos_dm[i0] + a1[:, None] * pos_dm[i1] + a2[:, None] * pos_dm[i2]
        nrm_map[gy, gx] = a0[:, None] * norms[i0] + a1[:, None] * norms[i1] + a2[:, None] * norms[i2]
        ao_map[gy, gx] = a0 * conc[i0] + a1 * conc[i1] + a2 * conc[i2]
        cov[gy, gx] = 1

    # Dilate 4px across UV seam borders to eliminate black mipmap seams!
    for _ in range(4):
        empty = (cov == 0)
        if not np.any(empty):
            break
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            sc = np.roll(cov, (dy, dx), axis=(0, 1))
            fill = empty & (sc == 1)
            if np.any(fill):
                xyz_map[fill] = np.roll(xyz_map, (dy, dx), axis=(0, 1))[fill]
                nrm_map[fill] = np.roll(nrm_map, (dy, dx), axis=(0, 1))[fill]
                ao_map[fill] = np.roll(ao_map, (dy, dx), axis=(0, 1))[fill]
                cov[fill] = 1
                empty = (cov == 0)
    return xyz_map, nrm_map, ao_map, cov


def smoothstep_np(edge0, edge1, x):
    d = np.asarray(edge1, dtype=np.float32) - np.asarray(edge0, dtype=np.float32)
    safe_d = np.where(np.abs(d) < 1e-6, np.where(d < 0, -1e-6, 1e-6), d)
    t = np.clip((x - edge0) / safe_d, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def load_mask(raw_dir, name, sz=1024):
    im = Image.open(os.path.join(raw_dir, name)).convert('L').resize((sz, sz), Image.BILINEAR)
    return np.asarray(im, dtype=np.float32) / 255.0


def bake_skin_pbr_maps(prof, raw_dir, out_dir, xyz_map, nrm_map, ao_map, eye_l_dm, head_y_dm, sz=1024):
    """Generates tactile photographic-grade 1024x1024 skin Albedo + Sobel Normal + Roughness."""
    rng = np.random.default_rng(prof['seed'])
    m_lips = load_mask(raw_dir, 'mask_lips.jpg', sz)
    m_ears = load_mask(raw_dir, 'mask_ears.jpg', sz)
    m_lids = load_mask(raw_dir, 'mask_eyelids.jpg', sz)
    m_mouth = load_mask(raw_dir, 'mask_mouth.jpg', sz)

    X = xyz_map[:, :, 0]
    Y = xyz_map[:, :, 1]
    Z = xyz_map[:, :, 2]
    AX = np.abs(X)
    NY = nrm_map[:, :, 1]
    ex, ey, ez = float(eye_l_dm[0]), float(eye_l_dm[1]), float(eye_l_dm[2])

        # Slightly richer scale-independent pore frequency for crisp 2048x2048 close-ups
    n_low = make_value_noise(sz, 24, rng)
    n_mid = make_value_noise(sz, 72, rng)
    n_hi = make_value_noise(sz, 220, rng)
    n_pore = make_value_noise(sz, 580, rng)
    n_micro = rng.random((sz, sz), dtype=np.float32)

    fbm = 0.45 * n_low + 0.35 * n_mid + 0.20 * n_hi
    mottle_r = (make_value_noise(sz, 28, rng) - 0.5) * 0.14 + (n_hi - 0.5) * 0.08
    mottle_y = (make_value_noise(sz, 20, rng) - 0.5) * 0.12

    base = np.array(prof['skin_rgb'], dtype=np.float32)
    warm = np.array(prof['warm_rgb'], dtype=np.float32)
    cool = np.array(prof['cool_rgb'], dtype=np.float32)
    lip = np.array(prof['lip_rgb'], dtype=np.float32)
    ao_c = np.array(prof['ao_rgb'], dtype=np.float32)
    brow_c = np.array(prof['brow_rgb'], dtype=np.float32)
    hair_c = np.array(prof['hair_rgb'], dtype=np.float32)

    col = np.broadcast_to(base, (sz, sz, 3)).copy()

    # 1. Authentic 3-zone human facial dermatology
    front = smoothstep_np(0.45, 1.05, Z)
    z_forehead = smoothstep_np(ey + 0.15, ey + 0.55, Y) * front
    z_midface = np.exp(-((Y - (ey - 0.30)) ** 2) / 0.14) * front * (1.0 - smoothstep_np(0.58, 0.85, AX))
    z_nose = np.exp(-((AX) ** 2) / 0.032 - ((Y - (ey - 0.34)) ** 2) / 0.065) * smoothstep_np(1.15, 1.48, Z)
    z_jaw = smoothstep_np(ey - 0.35, ey - 0.65, Y) * smoothstep_np(head_y_dm - 0.82, head_y_dm - 0.50, Y) * smoothstep_np(0.55, 1.10, Z)

    # Subtle golden-ivory forehead highlight
    col += z_forehead[:, :, None] * np.array([6.0, 4.0, -3.0], dtype=np.float32)
    # Subtle natural capillary redness across cheeks, nose, ears!
    red_w = np.clip(z_midface * 0.19 + z_nose * 0.25 + m_ears * 0.24, 0.0, 0.42)
    col = col * (1.0 - red_w[:, :, None]) + warm * red_w[:, :, None]
    # Subtle cool lower-face shadow (bearded skin has cooler subcutaneous tone!)
    col = col * (1.0 - (z_jaw * 0.16)[:, :, None]) + cool * (z_jaw * 0.16)[:, :, None]

    # Organic melanin/hemoglobin blotchiness (kills smooth CG clay!)
    col[:, :, 0] += mottle_r * 62.0 + mottle_y * 28.0 + (fbm - 0.5) * 14.0
    col[:, :, 1] += mottle_r * 16.0 + mottle_y * 22.0 + (fbm - 0.5) * 11.0
    col[:, :, 2] += -mottle_r * 8.0 - mottle_y * 10.0 + (fbm - 0.5) * 9.0

    # Subtle realistic freckles / sun-spots on nose bridge & upper cheeks
    if prof['freckles'] > 0:
        fr_zone = (z_midface + z_nose * 0.9) * smoothstep_np(ey - 0.45, ey - 0.12, Y)
        fr_dots = smoothstep_np(0.76, 0.88, n_pore) * fr_zone * prof['freckles'] * 0.42
        col = col * (1.0 - fr_dots[:, :, None]) + ao_c * fr_dots[:, :, None]

    # Subtle fine dermal pores darkening albedo slightly
    pore_zone = front * (0.55 + 0.45 * (z_nose + z_midface + z_forehead * 0.6))
    pore_h = (n_pore * 0.65 + n_micro * 0.35)
    pore_dip = smoothstep_np(0.32, 0.08, pore_h) * pore_zone
    col -= pore_dip[:, :, None] * 9.5

    # 2. REAL Laplacian curvature Ambient Occlusion (nostrils, ear folds, eye creases, philtrum, lips!)
    curv_ao = np.clip(ao_map * 14.5, 0.0, 0.62)
    col = col * (1.0 - curv_ao[:, :, None]) + ao_c * curv_ao[:, :, None]

    # Eyelid delicate shadow & under-eye crease + tightline lash root darkening
    lid_ao = m_lids * 0.24
    col = col * (1.0 - lid_ao[:, :, None]) + ao_c * lid_ao[:, :, None]
    eye_dist_xy = np.hypot((AX - ex) / 0.165, (Y - ey) / 0.088)
    lash_rim = np.exp(-((eye_dist_xy - 0.96) ** 2) / 0.045) * smoothstep_np(ez - 0.04, ez + 0.08, Z) * smoothstep_np(ey - 0.06, ey + 0.01, Y)
    col = col * (1.0 - (lash_rim * 0.58)[:, :, None]) + np.array([18.0, 14.0, 12.0]) * (lash_rim * 0.58)[:, :, None]

    # Deep natural nostril underside darkening (using real mesh normal ny < -0.35 under nose tip!)
    nostril_mask = smoothstep_np(-0.22, -0.62, NY) * smoothstep_np(0.18, 0.06, AX) * np.exp(-((Y - (ey - 0.47)) ** 2) / 0.008) * smoothstep_np(1.32, 1.56, Z)
    col = col * (1.0 - (nostril_mask * 0.78)[:, :, None]) + np.array([28.0, 16.0, 14.0]) * (nostril_mask * 0.78)[:, :, None]

    # Subtle nasolabial fold shadow (realistic adult depth, NOT gaunt!)
    nl_x = 0.20 + np.clip((ey - 0.36 - Y) * 0.48, 0.0, 0.22)
    nl_mask = np.exp(-((AX - nl_x) ** 2) / 0.0032) * smoothstep_np(ey - 0.72, ey - 0.55, Y) * smoothstep_np(ey - 0.34, ey - 0.44, Y) * smoothstep_np(1.15, 1.38, Z)
    col = col * (1.0 - (nl_mask * 0.16)[:, :, None]) + ao_c * (nl_mask * 0.16)[:, :, None]

    # Natural muted adult lips + subtle organic vertical lip crease modulation
    lip_lines = np.sin(X * 155.0 + n_mid * 5.0) * 0.5 + 0.5
    lip_w = np.clip(m_lips * 0.72, 0.0, 0.76)
    lip_tex = lip * (0.94 + 0.09 * lip_lines[:, :, None])
    col = col * (1.0 - lip_w[:, :, None]) + lip_tex * lip_w[:, :, None]

    # Dark warm oral cavity interior
    mouth_w = np.clip(m_mouth * 0.92, 0.0, 0.95)
    col = col * (1.0 - mouth_w[:, :, None]) + np.array([48.0, 18.0, 20.0]) * mouth_w[:, :, None]

    # 3. BRUSHED REALISTIC INDIVIDUAL EYEBROW HAIRS (3D-aligned on MakeHuman brow ridge!)
    bx_t = (AX - 0.11) / 0.43  # 0 (inner glabella) -> 1 (outer temple tip)
    brow_arch_y = ey + 0.215 + 0.045 * np.sin(np.clip(bx_t, 0, 1) * math.pi * 0.88) - 0.018 * np.clip(bx_t, 0, 1)
    brow_half_h = 0.048 * (1.0 - 0.42 * np.clip(bx_t, 0, 1) ** 1.6) * smoothstep_np(-0.04, 0.08, bx_t) * (1.0 - smoothstep_np(0.82, 1.04, bx_t))
    dy_b = np.abs(Y - brow_arch_y)
    brow_env = (1.0 - smoothstep_np(brow_half_h * 0.45, np.maximum(0.004, brow_half_h), dy_b)) * (bx_t >= -0.05) * (bx_t <= 1.05) * smoothstep_np(0.92, 1.18, Z)
    # Dense fine natural individual eyebrow hair fibers (zero thick zebra stripes!)
    ang_coord = (AX * 340.0 - (Y - ey) * 460.0 * (0.45 + 0.7 * np.clip(bx_t, 0, 1))) + n_hi * 3.5
    hair_fib = smoothstep_np(0.15, 0.75, (np.sin(ang_coord) * 0.5 + 0.5) * 0.55 + n_micro * 0.55)
    brow_alpha = np.clip(brow_env * (0.68 + 0.32 * hair_fib) * 0.86, 0.0, 0.88)
    col = col * (1.0 - brow_alpha[:, :, None]) + brow_c * brow_alpha[:, :, None]

    # 4. AUTHENTIC FOLLICLE-LEVEL 5-O'CLOCK BEARD STUBBLE!
    stubble_bump = np.zeros((sz, sz), dtype=np.float32)
    st_amt = prof['stubble']
    if st_amt > 0.01:
        jaw_line_y = ey - 0.58 + 0.28 * smoothstep_np(0.32, 0.72, AX)
        cheek_be = (1.0 - smoothstep_np(jaw_line_y - 0.06, jaw_line_y + 0.14, Y)) * smoothstep_np(ey - 1.16, ey - 0.92, Y) * smoothstep_np(0.28, 0.62, Z) * (1.0 - smoothstep_np(0.68, 0.84, AX))
        stache = np.exp(-((AX) ** 2) / 0.11 - ((Y - (ey - 0.55)) ** 2) / 0.0085) * smoothstep_np(1.18, 1.40, Z)
        chin_be = np.exp(-((AX) ** 2) / 0.16 - ((Y - (ey - 0.88)) ** 2) / 0.055) * smoothstep_np(0.88, 1.18, Z)
        lip_keepout = 1.0 - np.clip(m_lips * 1.45, 0.0, 1.0)
        b_zone = np.clip(np.maximum(np.maximum(cheek_be * 0.78, stache * 0.95), chin_be * 0.95) * lip_keepout, 0.0, 1.0)
        follicles = smoothstep_np(0.56, 0.86, n_micro * 0.72 + n_pore * 0.28)
        st_shade = b_zone * st_amt * (0.28 + 0.52 * follicles)
        st_col = hair_c * 0.85 + cool * 0.15
        col = col * (1.0 - st_shade[:, :, None]) + st_col * st_shade[:, :, None]
        stubble_bump = b_zone * follicles * st_amt

    # 5. Subtle short scalp-fade shadow under hair cap & sideburns (no stark bald edge!)
    hairline_y = ey + 0.62 - 0.18 * smoothstep_np(0.32, 0.74, AX) - 0.95 * smoothstep_np(0.55, -0.35, Z)
    scalp_mask = smoothstep_np(hairline_y - 0.08, hairline_y + 0.14, Y) * smoothstep_np(ey - 0.55, ey - 0.20, Y)
    sideburn = np.exp(-((AX - 0.68) ** 2) / 0.015) * smoothstep_np(ey - 0.28, ey - 0.05, Y) * smoothstep_np(0.18, 0.55, Z) * (1.0 - smoothstep_np(0.68, 0.84, Z))
    h_fade = np.clip(np.maximum(scalp_mask * 0.78, sideburn * 0.52) * (0.72 + 0.28 * n_micro), 0.0, 0.82)
    col = col * (1.0 - h_fade[:, :, None]) + hair_c * h_fade[:, :, None]

    # Subtle neck tendon / under-jaw shadow
    under_chin = smoothstep_np(head_y_dm - 0.35, head_y_dm - 0.68, Y) * smoothstep_np(0.95, 0.45, Z) * 0.22
    col = col * (1.0 - under_chin[:, :, None]) + ao_c * under_chin[:, :, None]

    col_u8 = np.clip(col, 0, 255).astype(np.uint8)
    Image.fromarray(col_u8, 'RGB').save(os.path.join(out_dir, f"{prof['id']}_skin_diff.jpg"), 'JPEG', quality=92, optimize=True)

    # 6. TRUE TANGENT-SPACE SOBEL NORMAL MAP (1024x1024 OpenGL +Y!)
    h_field = (
        (n_pore - 0.5) * (0.55 + 0.85 * pore_zone)
        + (n_micro - 0.5) * 0.36
        + (n_hi - 0.5) * 0.28
        + np.sin(Y * 140.0 + n_mid * 3.0) * z_forehead * 0.18       # delicate forehead grain
        + (lip_lines - 0.5) * m_lips * 0.95                          # vertical lip creases!
        + brow_alpha * 1.15                                          # raised eyebrow hairs!
        + stubble_bump * 0.85                                        # tactile beard follicles!
        - nl_mask * 0.45                                             # subtle nasolabial crease
    )
    gx = (np.roll(h_field, -1, axis=1) - np.roll(h_field, 1, axis=1)) * 1.85
    gy = (np.roll(h_field, -1, axis=0) - np.roll(h_field, 1, axis=0)) * 1.85
    nx, ny, nz = -gx, gy, np.ones_like(gx)
    inv_l = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nrm_u8 = np.stack([(nx * inv_l * 0.5 + 0.5), (ny * inv_l * 0.5 + 0.5), (nz * inv_l * 0.5 + 0.5)], axis=-1)
    nrm_u8 = np.clip(nrm_u8 * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(nrm_u8, 'RGB').save(os.path.join(out_dir, f"{prof['id']}_skin_norm.jpg"), 'JPEG', quality=92, optimize=True)

    # 7. SPATIALLY VARYING SKIN ROUGHNESS MAP (1024x1024: T-zone natural sheen vs matte jaw!)
    rough = np.full((sz, sz), 0.66, dtype=np.float32)
    rough -= z_nose * 0.20           # subtle realistic oil sheen on nose!
    rough -= z_forehead * 0.12       # subtle sheen on forehead center!
    rough -= z_midface * 0.06        # soft satin cheekbones
    rough -= m_lips * 0.22           # slightly moist natural lips (0.44)
    rough += (n_pore - 0.5) * 0.12
    rough += brow_alpha * 0.20 + stubble_bump * 0.16 + h_fade * 0.18
    r_u8 = np.clip(rough * 255.0, 75, 242).astype(np.uint8)
    Image.fromarray(r_u8, 'L').save(os.path.join(out_dir, f"{prof['id']}_skin_rough.jpg"), 'JPEG', quality=90, optimize=True)


def make_eye_textures(raw_dir, out_dir):
    """Crops exact photographic eyeball (pupil+iris+sclera capillaries, excluding transparent cornea)
    from CC0 MakeHuman brown_eye.png into brown, steel-blue, and dark-espresso 512x512 planar maps."""
    src = Image.open(os.path.join(raw_dir, 'brown_eye.png')).convert('RGBA')
    bg = Image.new('RGBA', src.size, (222, 214, 210, 255))
    comp = Image.alpha_composite(bg, src).convert('RGB')
    arr = np.asarray(comp, dtype=np.float32)

    q = arr[:512, 512:, :].mean(2)
    ys, xs = np.nonzero(q < 14)
    cx, cy, rad = 512 + int(round(xs.mean())), int(round(ys.mean())), 260
    ca = np.asarray(comp.crop((cx - rad, cy - rad, cx + rad, cy + rad)).resize((512, 512), Image.LANCZOS), dtype=np.float32)

    yy, xx = np.mgrid[0:512, 0:512]
    dist = np.hypot(xx - 256, yy - 256)
    iris_ring = smoothstep_np(36.0, 48.0, dist) * (1.0 - smoothstep_np(108.0, 124.0, dist))

    br = ca.copy()
    br[:, :, 0] += iris_ring * 28; br[:, :, 1] += iris_ring * 18; br[:, :, 2] += iris_ring * 8
    Image.fromarray(np.clip(br * 0.96, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, 'eye_brown.jpg'), 'JPEG', quality=94)

    lum = 0.299 * ca[:, :, 0] + 0.587 * ca[:, :, 1] + 0.114 * ca[:, :, 2]
    bl_v = np.power(np.clip(lum / 100.0, 0.0, 1.0), 0.72) * 168.0
    bl = ca.copy()
    bl[:, :, 0] = ca[:, :, 0] * (1 - iris_ring) + (bl_v * 0.42) * iris_ring
    bl[:, :, 1] = ca[:, :, 1] * (1 - iris_ring) + (bl_v * 0.72) * iris_ring
    bl[:, :, 2] = ca[:, :, 2] * (1 - iris_ring) + np.minimum(255.0, bl_v * 1.05) * iris_ring
    Image.fromarray(np.clip(bl * 0.96, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, 'eye_blue.jpg'), 'JPEG', quality=94)

    dk = ca.copy()
    dk[:, :, 0] += iris_ring * 8; dk[:, :, 1] += iris_ring * 4
    Image.fromarray(np.clip(dk * 0.95, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, 'eye_dark.jpg'), 'JPEG', quality=94)


def make_hair_pbr_maps(out_dir):
    """Generates rich high-contrast brushed adult hair fiber albedo/normal/roughness map."""
    sz = 512
    rng = np.random.default_rng(7744)
    al = np.full((sz, sz), 165.0, dtype=np.float32)
    ht = np.full((sz, sz), 0.5, dtype=np.float32)
    for x in range(sz):
        strand = rng.random()
        al[:, x] = 115.0 + strand * 115.0
        ht[:, x] = strand
    # Gentle longitudinal wave modulation
    yy = np.linspace(0, 2 * math.pi, sz)[:, None]
    al *= (0.86 + 0.14 * np.sin(yy * 3.0))
    # Soft micro-blur horizontally so strands look fine & silky, never jagged pixels
    im_a = Image.fromarray(np.clip(al, 0, 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(0.5))
    im_a.convert('RGB').save(os.path.join(out_dir, 'hair_fiber_diff.jpg'), 'JPEG', quality=90)
    gx = (np.roll(ht, -1, axis=1) - np.roll(ht, 1, axis=1)) * 2.4
    gy = (np.roll(ht, -1, axis=0) - np.roll(ht, 1, axis=0)) * 0.4
    nx, ny, nz = -gx, gy, np.ones_like(gx)
    il = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    n_u8 = np.clip(np.stack([nx * il * 0.5 + 0.5, ny * il * 0.5 + 0.5, nz * il * 0.5 + 0.5], -1) * 255, 0, 255).astype(np.uint8)
    Image.fromarray(n_u8, 'RGB').save(os.path.join(out_dir, 'hair_fiber_norm.jpg'), 'JPEG', quality=90)


def extract_submesh(verts, uvs, faces, allowed_vset, origin_dm, morph_deltas_dm=None):
    """Deduplicates (vi, ti) pairs & triangulates quads cleanly into flat numpy arrays (meters!)."""
    pair_map = {}
    out_pos, out_uv, out_orig_vi, tris = [], [], [], []
    for f in faces:
        if not all(vi in allowed_vset for vi, _ in f):
            continue
        f_idx = []
        for vi, ti in f:
            key = (vi, ti)
            ni = pair_map.get(key)
            if ni is None:
                ni = len(out_pos)
                pair_map[key] = ni
                out_pos.append((verts[vi] - origin_dm) * SCALE)
                if 0 <= ti < len(uvs):
                    out_uv.append([uvs[ti, 0], 1.0 - uvs[ti, 1]])  # glTF top-left V!
                else:
                    out_uv.append([0.5, 0.5])
                out_orig_vi.append(vi)
            f_idx.append(ni)
        for k in range(1, len(f_idx) - 1):
            tris.append([f_idx[0], f_idx[k], f_idx[k + 1]])

    pos = np.array(out_pos, dtype=np.float32)
    uv = np.array(out_uv, dtype=np.float32)
    tri_arr = np.array(tris, dtype=np.uint32)
    orig_vi = np.array(out_orig_vi, dtype=np.int32)
    nrm = compute_smooth_normals(pos, tri_arr)

    morphs = []
    if morph_deltas_dm:
        for name, d_dm in morph_deltas_dm:
            dm = d_dm[orig_vi] * SCALE
            morphs.append((name, dm.astype(np.float32)))
    return pos, nrm, uv, tri_arr, orig_vi, morphs


def build_sculpted_scalp_hair(verts_dm, faces, body_head_v, origin_dm, eye_l_dm):
    """Builds a tight-fitting textured short adult male hair shell directly off real hm08 scalp!"""
    ey = float(eye_l_dm[1])
    scalp_v = set()
    for vi in body_head_v:
        x, y, z = float(verts_dm[vi, 0]), float(verts_dm[vi, 1]), float(verts_dm[vi, 2])
        ax = abs(x)
        # Authentic masculine hairline: slightly higher receding corners, clean nape fade at -Z!
        hl_y = ey + 0.64 - 0.14 * max(0.0, min(1.0, (ax - 0.28) / 0.44)) - 1.02 * max(0.0, min(1.0, (0.58 - z) / 0.85))
        if y >= hl_y and y >= ey - 0.42:
            # Exclude ears (x > 0.72 around y near eye!)
            if not (ax > 0.72 and y < ey + 0.30 and z > -0.15 and z < 0.72):
                scalp_v.add(vi)

    # Extract raw scalp submesh & compute normals
    v_map = {}
    pts, tris, orig = [], [], []
    for f in faces:
        if not all(vi in scalp_v for vi, _ in f):
            continue
        fi = []
        for vi, _ in f:
            ni = v_map.get(vi)
            if ni is None:
                ni = len(pts)
                v_map[vi] = ni
                pts.append(verts_dm[vi].copy())
                orig.append(vi)
            fi.append(ni)
        for k in range(1, len(fi) - 1):
            tris.append([fi[0], fi[k], fi[k + 1]])
    pts = np.array(pts, dtype=np.float32)
    tris = np.array(tris, dtype=np.uint32)
    nrm = compute_smooth_normals(pts, tris)

    # Offset outward along scalp normals: fuller layered textured top (~1.6 cm), close tapered sides/back (~0.45 cm)!
    out_dm = pts.copy()
    uvs = np.zeros((len(pts), 2), dtype=np.float32)
    for i in range(len(pts)):
        x, y, z = float(pts[i, 0]), float(pts[i, 1]), float(pts[i, 2])
        ax = abs(x)
        top_w = max(0.0, min(1.0, (y - (ey + 0.56)) / 0.52))
        front_w = max(0.0, min(1.0, (z - 0.15) / 0.90))
        hl_y = ey + 0.64 - 0.14 * max(0.0, min(1.0, (ax - 0.28) / 0.44)) - 1.02 * max(0.0, min(1.0, (0.58 - z) / 0.85))
        edge_taper = max(0.0, min(1.0, (y - hl_y) / 0.16))
        # Natural sculpted directional hair clump waves (sweeping gently right & slightly forward!)
        wave = (
            math.sin((x * 16.0 - z * 7.5) + math.sin(z * 5.0) * 0.8) * 0.028
            + math.sin(x * 29.0 + z * 11.0) * 0.012
        ) * (0.35 + 0.65 * top_w)
        quiff = 0.095 * top_w * front_w * max(0.0, 1.0 - (x - 0.15) ** 2 / 0.65)
        thick = (0.042 + 0.115 * top_w + quiff + wave) * (0.28 + 0.72 * edge_taper)
        out_dm[i] += nrm[i] * thick
        # Slight upward/side sweep on crown
        out_dm[i, 1] += quiff * 0.42
        out_dm[i, 0] += top_w * front_w * 0.022
        # Clean directional hair flow UVs (U across strands, V along crown->front/back!)
        uvs[i, 0] = (x * 1.45 + 0.5)
        uvs[i, 1] = (z * 0.85 + y * 0.35)

    pos = (out_dm - origin_dm) * SCALE
    nrm_out = compute_smooth_normals(pos, tris)
    return pos.astype(np.float32), nrm_out.astype(np.float32), uvs.astype(np.float32), tris


def write_glb(path, mesh_specs):
    """
    Minimal compliant glTF 2.0 binary (.glb) writer supporting multiple named nodes,
    normals, UVs, uint32 indices, and GPU morphTargets (POSITION deltas) w/ extras.targetNames!
    """
    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    meshes = []
    nodes = []

    def add_buf(arr_bytes, target=None):
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        off = len(bin_chunks)
        bin_chunks.extend(arr_bytes)
        bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(arr_bytes)}
        if target is not None:
            bv['target'] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def add_acc(bv, comp_type, count, typ, mn=None, mx=None):
        acc = {'bufferView': bv, 'componentType': comp_type, 'count': int(count), 'type': typ}
        if mn is not None:
            acc['min'] = [float(x) for x in mn]
        if mx is not None:
            acc['max'] = [float(x) for x in mx]
        idx = len(accessors)
        accessors.append(acc)
        return idx

    for spec in mesh_specs:
        name = spec['name']
        pos = np.ascontiguousarray(spec['pos'], dtype=np.float32)
        nrm = np.ascontiguousarray(spec['nrm'], dtype=np.float32)
        uv = np.ascontiguousarray(spec['uv'], dtype=np.float32)
        idx_arr = np.ascontiguousarray(spec['tris'].reshape(-1), dtype=np.uint32)

        bv_p = add_buf(pos.tobytes(), 34962)
        bv_n = add_buf(nrm.tobytes(), 34962)
        bv_u = add_buf(uv.tobytes(), 34962)
        bv_i = add_buf(idx_arr.tobytes(), 34963)

        a_p = add_acc(bv_p, 5126, len(pos), 'VEC3', pos.min(axis=0), pos.max(axis=0))
        a_n = add_acc(bv_n, 5126, len(nrm), 'VEC3')
        a_u = add_acc(bv_u, 5126, len(uv), 'VEC2')
        a_i = add_acc(bv_i, 5125, len(idx_arr), 'SCALAR', [int(idx_arr.min())], [int(idx_arr.max())])

        prim = {'attributes': {'POSITION': a_p, 'NORMAL': a_n, 'TEXCOORD_0': a_u}, 'indices': a_i, 'mode': 4}
        mesh_obj = {'name': name, 'primitives': [prim]}

        morphs = spec.get('morphs') or []
        if morphs:
            targets = []
            tnames = []
            for mname, md in morphs:
                mda = np.ascontiguousarray(md, dtype=np.float32)
                bv_m = add_buf(mda.tobytes(), 34962)
                a_m = add_acc(bv_m, 5126, len(mda), 'VEC3', mda.min(axis=0), mda.max(axis=0))
                targets.append({'POSITION': a_m})
                tnames.append(mname)
            prim['targets'] = targets
            mesh_obj['weights'] = [0.0] * len(morphs)
            mesh_obj['extras'] = {'targetNames': tnames}

        mi = len(meshes)
        meshes.append(mesh_obj)
        node = {'name': name, 'mesh': mi}
        if 'translation' in spec:
            node['translation'] = [float(x) for x in spec['translation']]
        nodes.append(node)

    while len(bin_chunks) % 4 != 0:
        bin_chunks.append(0)

    gltf = {
        'asset': {'version': '2.0', 'generator': 'DanielGomezz-V11-CC0-Compiler'},
        'scene': 0,
        'scenes': [{'nodes': list(range(len(nodes)))}],
        'nodes': nodes,
        'meshes': meshes,
        'buffers': [{'byteLength': len(bin_chunks)}],
        'bufferViews': buffer_views,
        'accessors': accessors,
    }
    jbytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    while len(jbytes) % 4 != 0:
        jbytes += b' '

    total_len = 12 + 8 + len(jbytes) + 8 + len(bin_chunks)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total_len))
        f.write(struct.pack('<II', len(jbytes), 0x4E4F534A))
        f.write(jbytes)
        f.write(struct.pack('<II', len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)


def main():
    assets_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        os.path.expanduser('~'), '.gemini', 'antigravity', 'scratch', 'danielgomezz-fb-shorts', 'engine', 'assets_cc0'
    )
    raw_dir = os.path.join(assets_dir, '_raw')
    out_dir = os.path.join(assets_dir, 'heads')
    os.makedirs(out_dir, exist_ok=True)

    print('Loading base.obj & vertex groups...')
    base_v, base_uv, base_f = parse_obj(os.path.join(raw_dir, 'base.obj'))
    n_v = len(base_v)
    with open(os.path.join(raw_dir, 'basemesh_vertex_groups.json'), 'r') as f:
        vg = json.load(f)

    # Preload high-poly eye meshes (centered locally at (0,0,0))
    ev, euv, ef = parse_obj(os.path.join(raw_dir, 'eye_high.obj'))
    eye_l_vset = set(i for i in range(len(ev)) if ev[i, 0] > 0)
    eye_r_vset = set(i for i in range(len(ev)) if ev[i, 0] < 0)
    eye_l_ctr_raw = ev[list(eye_l_vset)].mean(axis=0)
    eye_r_ctr_raw = ev[list(eye_r_vset)].mean(axis=0)

    # Shared eye & hair fiber textures
    print('Generating photographic eye variants & hair fiber maps...')
    make_eye_textures(raw_dir, out_dir)
    make_hair_pbr_maps(out_dir)

    # Preload combined FACS morph target deltas
    print('Loading 12 combined FACS expression morph targets...')
    morph_deltas_dm = []
    for mname, items in MORPH_SPECS:
        acc = np.zeros((n_v, 3), dtype=np.float32)
        for fn, w in items:
            acc += load_target_gz(os.path.join(raw_dir, fn), n_v) * w
        morph_deltas_dm.append((mname, acc))

    # Static teeth / tongue vertex sets
    up_teeth_set = set(expand_vg(vg, 'helper-upper-teeth'))
    lo_teeth_set = set(expand_vg(vg, 'helper-lower-teeth'))
    tongue_set = set(expand_vg(vg, 'helper-tongue'))

    meta_all = {}
    for prof in CHARACTER_PROFILES:
        cid = prof['id']
        print(f'=== Compiling head_{cid}.glb ===')
        vm = base_v.copy()
        for mfn, mw in prof['macros']:
            vm += load_target_gz(os.path.join(raw_dir, mfn), n_v) * mw

        # Head pivot origin = joint-head center (natural anatomical atlanto-occipital pivot!)
        j_head = vm[expand_vg(vg, 'joint-head')].mean(axis=0)
        j_neck = vm[expand_vg(vg, 'joint-neck')].mean(axis=0)
        j_eyel = vm[expand_vg(vg, 'joint-l-eye')].mean(axis=0)
        j_eyer = vm[expand_vg(vg, 'joint-r-eye')].mean(axis=0)
        hl_pts = vm[expand_vg(vg, 'helper-l-eye')]
        eye_diam_dm = float((hl_pts[:, 1].max() - hl_pts[:, 1].min()))
        eye_scale = eye_diam_dm / float(ev[list(eye_l_vset), 1].max() - ev[list(eye_l_vset), 1].min()) * 0.96

        # Slice clean body head + tight cylindrical neck (tucks cleanly inside jacket collars!)
        neck_cut_y = float(j_neck[1]) - 0.18
        body_head_v = set(
            i for i in range(13380)
            if vm[i, 1] > neck_cut_y and (vm[i, 1] > float(j_neck[1]) + 0.35 or abs(float(vm[i, 0])) < 0.78)
        )

        h_pos, h_nrm, h_uv, h_tri, h_ovi, h_morphs = extract_submesh(
            vm, base_uv, base_f, body_head_v, j_head, morph_deltas_dm
        )
        # Bake 2048x2048 crisp photographic skin PBR maps using EXACT 3D positions & Laplacian AO!
        h_conc = compute_vertex_concavity(h_pos / SCALE, h_tri, h_nrm)
        print(f'  Rasterizing 2048x2048 3D-projected skin maps ({len(h_tri)} tris)...')
        xyz_m, nrm_m, ao_m, _ = rasterize_xyz_maps(vm[h_ovi], h_nrm, h_conc, base_uv_from_gltf(h_uv), h_tri, sz=2048)
        bake_skin_pbr_maps(prof, raw_dir, out_dir, xyz_m, nrm_m, ao_m, j_eyel, float(j_head[1]), sz=2048)

        # High-poly left & right eyeballs positioned at exact anatomical orbital center
        el_pos, el_nrm, el_uv, el_tri, _, _ = extract_submesh(
            (ev - eye_l_ctr_raw) * eye_scale, euv, ef, eye_l_vset, np.zeros(3, np.float32)
        )
        er_pos, er_nrm, er_uv, er_tri, _, _ = extract_submesh(
            (ev - eye_r_ctr_raw) * eye_scale, euv, ef, eye_r_vset, np.zeros(3, np.float32)
        )
        # Align front bulge cleanly with helper-l-eye center
        el_tr = (hl_pts.mean(axis=0) - j_head) * SCALE
        hr_pts = vm[expand_vg(vg, 'helper-r-eye')]
        er_tr = (hr_pts.mean(axis=0) - j_head) * SCALE

        # Upper teeth, lower teeth & tongue (with exact jaw morph targets!)
        ut_pos, ut_nrm, ut_uv, ut_tri, _, _ = extract_submesh(vm, base_uv, base_f, up_teeth_set, j_head)
        lt_pos, lt_nrm, lt_uv, lt_tri, _, lt_morphs = extract_submesh(vm, base_uv, base_f, lo_teeth_set, j_head, morph_deltas_dm)
        tg_pos, tg_nrm, tg_uv, tg_tri, _, tg_morphs = extract_submesh(vm, base_uv, base_f, tongue_set, j_head, morph_deltas_dm)

        # Scalp-conforming sculpted textured short hair mesh
        hr_pos, hr_nrm, hr_uv, hr_tri = build_sculpted_scalp_hair(vm, base_f, body_head_v, j_head, j_eyel)

        glb_path = os.path.join(out_dir, f'head_{cid}.glb')
        write_glb(glb_path, [
            {'name': 'HeadSkin',   'pos': h_pos,  'nrm': h_nrm,  'uv': h_uv,  'tris': h_tri,  'morphs': h_morphs},
            {'name': 'EyeL',       'pos': el_pos, 'nrm': el_nrm, 'uv': el_uv, 'tris': el_tri, 'translation': el_tr.tolist()},
            {'name': 'EyeR',       'pos': er_pos, 'nrm': er_nrm, 'uv': er_uv, 'tris': er_tri, 'translation': er_tr.tolist()},
            {'name': 'TeethUp',    'pos': ut_pos, 'nrm': ut_nrm, 'uv': ut_uv, 'tris': ut_tri},
            {'name': 'TeethLo',    'pos': lt_pos, 'nrm': lt_nrm, 'uv': lt_uv, 'tris': lt_tri, 'morphs': lt_morphs},
            {'name': 'Tongue',     'pos': tg_pos, 'nrm': tg_nrm, 'uv': tg_uv, 'tris': tg_tri, 'morphs': tg_morphs},
            {'name': 'HairScalp',  'pos': hr_pos, 'nrm': hr_nrm, 'uv': hr_uv, 'tris': hr_tri},
        ])
        print(f'  Saved head_{cid}.glb ({os.path.getsize(glb_path)//1024} KB) | head tris={len(h_tri)} | hair tris={len(hr_tri)}')

        meta_all[cid] = {
            'glb': f'head_{cid}.glb',
            'skinDiff': f'{cid}_skin_diff.jpg',
            'skinNorm': f'{cid}_skin_norm.jpg',
            'skinRough': f'{cid}_skin_rough.jpg',
            'eyeTex': prof['eye_tex'],
            'skinHex': '#%02x%02x%02x' % prof['skin_rgb'],
            'hairHex': '#%02x%02x%02x' % prof['hair_rgb'],
            'eyeL': el_tr.round(5).tolist(),
            'eyeR': er_tr.round(5).tolist(),
            'headMin': h_pos.min(axis=0).round(5).tolist(),
            'headMax': h_pos.max(axis=0).round(5).tolist(),
            'neckCutLocalY': round(float((neck_cut_y - j_head[1]) * SCALE), 5),
            'morphNames': [m[0] for m in MORPH_SPECS],
        }

    with open(os.path.join(out_dir, 'heads_meta.json'), 'w') as f:
        json.dump(meta_all, f, indent=2)
    print('COMPILE_HEADS_OK=1')


def base_uv_from_gltf(uv_gltf):
    out = uv_gltf.copy()
    out[:, 1] = 1.0 - out[:, 1]
    return out


if __name__ == '__main__':
    main()
