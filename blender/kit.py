"""Shape tools for remodel_parts.py: rounded boxes, turned shapes, bent wires, printed text, and the Part that collects them.

Everything a part is made of is merged by material, so a detailed part still draws as a handful of pieces.
"""
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, "textures")
FONT = {}


# ------------------------------------------------------------------ materials
def material(name, color, metal=0.0, rough=0.5, alpha=1.0, emit=None, image=None, normal=None, bump=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rough
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except AttributeError:
            m.blend_method = "BLEND"
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = 1.0
    if image:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEX, image + ".png"), check_existing=True)
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if normal:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(os.path.join(TEX, normal + ".png"), check_existing=True)
        t.image.colorspace_settings.name = "Non-Color"
        n = nt.nodes.new("ShaderNodeNormalMap")
        n.inputs["Strength"].default_value = bump
        nt.links.new(t.outputs["Color"], n.inputs["Color"])
        nt.links.new(n.outputs["Normal"], b.inputs["Normal"])
    return m


# ------------------------------------------------------------------ shapes (each returns a bmesh)
def move(bm, loc=(0, 0, 0), rz=0, rx=0, ry=0, scale=None):
    m = Matrix.Translation(Vector(loc)) @ Matrix.Rotation(math.radians(rz), 4, "Z") @ Matrix.Rotation(math.radians(ry), 4, "Y") @ Matrix.Rotation(math.radians(rx), 4, "X")
    if scale:
        m = m @ Matrix.Diagonal((*scale, 1))
    bm.transform(m)
    if scale and scale[0] * scale[1] * scale[2] < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return bm


def bevel(bm, r, seg=2, angle=30):
    bm.edges.ensure_lookup_table()
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    if es and r > 0:
        bmesh.ops.bevel(bm, geom=es, offset=r, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def box(sx, sy, sz, x=0, y=0, z=0, r=0.0, seg=2):
    """a box centred on x, y, z with rounded edges"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if r:
        bevel(bm, min(r, sx * .49, sy * .49, sz * .49), seg)
    return move(bm, (x, y, z))


def slab(sx, sy, z0, z1, x=0, y=0, r=0.0, seg=2):
    return box(sx, sy, z1 - z0, x, y, (z0 + z1) / 2, r, seg)


AX = {"Z": (0, 0, 0), "X": (0, 90, 0), "Y": (-90, 0, 0)}       # where a turned shape points


def lathe(profile, x=0, y=0, z=0, axis="Z", seg=28, uv=False, start=0.0, close=True):
    """turn a list of (radius, height) round an axis; radius 0 closes the end"""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new("UVMap") if uv else None
    rings = []
    for r, h in profile:
        if r <= 1e-6:
            rings.append([bm.verts.new((0, 0, h))])
        else:
            rings.append([bm.verts.new((r * math.cos(start + math.tau * i / seg), r * math.sin(start + math.tau * i / seg), h)) for i in range(seg)])
    lo, hi = min(p[1] for p in profile), max(p[1] for p in profile)
    for a, b, pa, pb in zip(rings, rings[1:], profile, profile[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                vs, us = [a[0], b[j], b[i]], [(i + .5, pa[1]), (i + 1, pb[1]), (i, pb[1])]
            elif len(b) == 1:
                vs, us = [a[i], a[j], b[0]], [(i, pa[1]), (i + 1, pa[1]), (i + .5, pb[1])]
            else:
                vs, us = [a[i], a[j], b[j], b[i]], [(i, pa[1]), (i + 1, pa[1]), (i + 1, pb[1]), (i, pb[1])]
            f = bm.faces.new(vs)
            if layer:
                for loop, (u, v) in zip(f.loops, us):
                    loop[layer].uv = (u / seg, (v - lo) / (hi - lo))
    if close:
        for ring, up in ((rings[0], False), (rings[-1], True)):
            if len(ring) > 1:
                bm.faces.new(ring if up else ring[::-1])
    if profile[-1][1] < profile[0][1] and not uv:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rx, ry, _ = AX[axis]
    return move(bm, (x, y, z), rx=rx, ry=ry)


def cyl(r, h, x=0, y=0, z=0, axis="Z", seg=24, b=0.0, r2=None):
    """a cylinder standing on x, y, z (or reaching out along +X / +Y), b = rounded rims"""
    r2 = r if r2 is None else r2
    if b:
        q = b * 0.3
        p = [(r - b, 0), (r - q, q), (r, b), (r2, h - b), (r2 - q, h - q), (r2 - b, h)]
    else:
        p = [(r, 0), (r2, h)]
    return lathe(p, x, y, z, axis, seg)


def ball(r, x=0, y=0, z=0, scale=(1, 1, 1), seg=20):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(6, seg // 2), radius=r)
    return move(bm, (x, y, z), scale=scale)


def prism(pts, z0, z1, r=0.0, seg=2, uv=None, caps=True):
    """push a flat outline (counter-clockwise) up from z0 to z1; uv = (x0, y0, x1, y1) lays a picture over the top"""
    bm = bmesh.new()
    a = [bm.verts.new((x, y, z0)) for x, y in pts]
    b = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    if caps:
        bm.faces.new(a[::-1])
        bm.faces.new(b)
    if r:
        bevel(bm, r, seg, 50)
    if uv:
        lay_over(bm, uv)
    return bm


def lay_over(bm, uv):
    layer = bm.loops.layers.uv.verify()
    x0, y0, x1, y1 = uv
    for f in bm.faces:
        for loop in f.loops:
            c = loop.vert.co
            loop[layer].uv = ((c.x - x0) / (x1 - x0), (c.y - y0) / (y1 - y0))
    return bm


def round_rect(w, d, r, x=0, y=0, n=5):
    out = []
    for cx, cy, a0 in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            out.append((x + cx + r * math.cos(a), y + cy + r * math.sin(a)))
    return out


def ngon(n, r, x=0, y=0, turn=0.0):
    return [(x + r * math.cos(turn + math.tau * i / n), y + r * math.sin(turn + math.tau * i / n)) for i in range(n)]


def holed(pts, hole, z0, z1):
    """a plate with a round hole right through it: hole = (x, y, r)"""
    hx, hy, r = hole
    ang = sorted(math.atan2(y - hy, x - hx) for x, y in pts)
    more = [math.tau * i / 28 - math.pi for i in range(28)]
    ang = sorted(set([round(a, 4) for a in ang + more]))
    n = len(pts)

    def edge(a):
        dx, dy = math.cos(a), math.sin(a)
        best = None
        for i in range(n):
            (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % n]
            ex, ey = x2 - x1, y2 - y1
            det = dx * -ey + dy * ex
            if abs(det) < 1e-9:
                continue
            t = ((x1 - hx) * -ey + (y1 - hy) * ex) / det
            s = (dx * (y1 - hy) - dy * (x1 - hx)) / det
            if t > 0 and -1e-3 <= s <= 1 + 1e-3 and (best is None or t < best):
                best = t
        return hx + dx * best, hy + dy * best
    bm = bmesh.new()
    rings = [[bm.verts.new((*p, z)) for p in ps] for ps, z in (([edge(a) for a in ang], z1), ([edge(a) for a in ang], z0),
             ([(hx + r * math.cos(a), hy + r * math.sin(a)) for a in ang], z0), ([(hx + r * math.cos(a), hy + r * math.sin(a)) for a in ang], z1))]
    m = len(ang)
    for k in range(4):
        a, b = rings[k], rings[(k + 1) % 4]
        for i in range(m):
            j = (i + 1) % m
            bm.faces.new((a[i], b[i], b[j], a[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bend(pts, r=0.2, n=4):
    """round the corners of a path"""
    pts = [Vector(p) for p in pts]
    out = [pts[0]]
    for a, p, b in zip(pts, pts[1:], pts[2:]):
        u, v = a - p, b - p
        k = min(r, u.length * 0.48, v.length * 0.48)
        s, e = p + u.normalized() * k, p + v.normalized() * k
        for i in range(n + 1):
            t = i / n
            out.append(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t)
    out.append(pts[-1])
    return out


def curve(pts, n=8):
    """a soft line through every point (Catmull-Rom)"""
    p = [Vector(q) for q in pts]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    out = []
    for a, b, c, d in zip(p, p[1:], p[2:], p[3:]):
        for i in range(n):
            t = i / n
            out.append(0.5 * ((b * 2) + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t ** 3))
    out.append(p[-2])
    return out


def tube(pts, r=0.1, seg=8, fillet=0.22, flat=None):
    """a wire along a path; flat = (width, thickness) makes a strip instead of a round wire"""
    path = bend(pts, fillet) if fillet and len(pts) > 2 else [Vector(p) for p in pts]
    path = [p for i, p in enumerate(path) if i == 0 or (p - path[i - 1]).length > 1e-5]
    bm = bmesh.new()
    t = (path[1] - path[0]).normalized()
    up = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
    if flat and abs(t.z) < 0.9:                       # strips lie flat before they turn down
        up = Vector((0, 0, 1))
    side = t.cross(up).normalized()
    rings = []
    for i, p in enumerate(path):
        t2 = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        q = t.rotation_difference(t2)
        side = (q @ side).normalized()
        t = t2
        nrm = t.cross(side).normalized()
        if flat:
            w, h = flat[0] / 2, flat[1] / 2
            pr = [(w, h), (-w, h), (-w, -h), (w, -h)]
            rings.append([bm.verts.new(p + side * a + nrm * b) for a, b in pr])
        else:
            rings.append([bm.verts.new(p + side * (r * math.cos(math.tau * k / seg)) + nrm * (r * math.sin(math.tau * k / seg))) for k in range(seg)])
    m = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(m):
            j = (k + 1) % m
            bm.faces.new((a[k], a[j], b[j], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def helix(radius, z0, z1, turns, r, x=0, y=0, z=0, axis="Z", per=18, seg=6, start=0.0):
    n = int(turns * per)
    pts = [(radius * math.cos(start + math.tau * turns * i / n), radius * math.sin(start + math.tau * turns * i / n), z0 + (z1 - z0) * i / n) for i in range(n + 1)]
    rx, ry, _ = AX[axis]
    return move(tube(pts, r, seg, 0), (x, y, z), rx=rx, ry=ry)


FACE = {"up": (0, 0, 0), "front": (90, 0, 0), "back": (90, 0, 180), "right": (90, 0, 90), "left": (90, 0, -90)}


def text(s, size, x=0, y=0, z=0, face="up", turn=0, bold=True, wide=None):
    """flat printed letters lying on a face"""
    name = "arialbd.ttf" if bold else "arial.ttf"
    if name not in FONT:
        FONT[name] = bpy.data.fonts.load("C:/Windows/Fonts/" + name)
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.font, cu.size, cu.align_x, cu.align_y, cu.resolution_u = s, FONT[name], size, "CENTER", "CENTER", 3
    ob = bpy.data.objects.new("t", cu)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.curves.remove(cu)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    for la in list(bm.loops.layers.uv.values()):
        bm.loops.layers.uv.remove(la)
    for f in bm.faces:
        f.material_index = 0
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()
    if wide:
        w = max((v.co.x for v in bm.verts), default=1) * 2
        if w > wide:
            bmesh.ops.scale(bm, vec=(wide / w,) * 3, verts=bm.verts)
    rx, _, rz = FACE[face]
    bm.transform(Matrix.Rotation(math.radians(turn), 4, "Z"))
    bm.transform(Matrix.Rotation(math.radians(rx), 4, "X"))
    return move(bm, (x, y, z), rz=rz)


# ------------------------------------------------------------------ the part
class Part:
    def __init__(self, name, kind, pins):
        self.name = name
        self.root = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(self.root)
        self.root["kind"] = kind
        self.bins, self.at, self.scale, self.nodes = {}, Matrix.Identity(4), None, {None: self.root}
        for p, loc in pins.items():
            self.node(f"{name}_{p}", loc, pin=p)

    def node(self, name, loc, **props):
        """a named point, or something that moves on its own (a knob, a lever)"""
        ob = bpy.data.objects.new(name, None)
        bpy.context.scene.collection.objects.link(ob)
        ob.parent = self.root
        ob.location = loc
        for k, v in props.items():
            ob[k] = v
        self.nodes[name] = ob
        return name

    def add(self, mat, *shapes, on=None, name=None):
        for bm in shapes:
            if self.at != Matrix.Identity(4):
                bm.transform(self.at)
            self.bins.setdefault((on, mat.name, name), []).append(bm)
        return self

    def finish(self, sharp=36):
        for (on, mat, name), shapes in self.bins.items():
            out = bmesh.new()
            if any(b.loops.layers.uv for b in shapes):
                out.loops.layers.uv.new("UVMap")
            for b in shapes:
                me = bpy.data.meshes.new("t")
                b.to_mesh(me)
                b.free()
                out.from_mesh(me)
                bpy.data.meshes.remove(me)
            home = self.nodes[on]
            if self.scale:
                bmesh.ops.scale(out, vec=self.scale, verts=out.verts)
            bmesh.ops.translate(out, vec=-(home.location if on else Vector()), verts=out.verts)
            title = f"{self.name}_{name or mat}"
            me = bpy.data.meshes.new(title)
            out.to_mesh(me)
            out.free()
            me.materials.append(bpy.data.materials[mat])
            for f in me.polygons:
                f.use_smooth = True
            me.set_sharp_from_angle(angle=math.radians(sharp))
            ob = bpy.data.objects.new(title, me)
            bpy.context.scene.collection.objects.link(ob)
            ob.parent = home
            w = ob.modifiers.new("n", "WEIGHTED_NORMAL")
            w.keep_sharp = True
        return self.root
