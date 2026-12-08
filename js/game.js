// =====================================================================
// js/game.js  -  Prism Dash (Prism Nova Arcade UI + YOLO11n Hand-Pose)
//   - Giữ nguyên 100% luật chơi, vật lý, hitbox và mẫu chướng ngại gốc.
//   - Đồ họa nâng cấp: 5 Prism Biomes, khối pha lê 2 mặt sáng tối,
//     dải lụa chromatic ribbon trail, gợn sóng tiếp đất, tinh thể vỡ,
//     hậu cảnh bokeh tương tác và xem trước bàn tay khi di chuột.
//   - Tối ưu 60 FPS: cache glow sprite offscreen, không dùng shadowBlur
//     nặng trong vòng lặp hạt và khung xương.
// =====================================================================

(function () {
    "use strict";

    // =================================================================
    //  1. HẰNG SỐ GAME & BẢNG MÀU PRISM NOVA
    // =================================================================
    const ACTION_RUN = 0;
    const ACTION_SINGLE = 1;
    const ACTION_DOUBLE = 2;
    const ACTION_DUCK = 3;
    const ACTION_PAUSE = 4;
    const ACTION_RESUME = 5;
    const ACTION_NAMES = ["Chạy", "Nhảy", "Nhảy đôi", "Lép xuống", "Tạm dừng", "Tiếp tục"];
    const PAUSE_HOLD_MS = 900;
    const RESUME_HOLD_MS = 600;

    const SCREEN_WIDTH = 800;
    const SCREEN_HEIGHT = 450;
    const GROUND_Y = 330;
    const STEP_MS = 1000 / 60;

    const PLAYER_X = 100;
    const PLAYER_SIZE = 36;
    const GRAVITY = 0.8;
    const JUMP_STRENGTH = -15;
    const DOUBLE_JUMP_STRENGTH = -13;
    const SPIN_SPEED = 4.8;
    const FEET_MARGIN = 6;
    const LAND_TOLERANCE = 2;
    const FALL_DEATH_DEPTH = 30;
    const COYOTE_FRAMES = 5;

    const START_SPEED = 6;
    const SPEED_GROWTH = 1.2;
    const MAX_SPEED = 16;
    const POINTS_PER_LEVEL = 250;
    const DISTANCE_PER_POINT = 20;
    const COIN_POINTS = 10;
    const SPECIAL_FROM_LEVEL = 2;
    const HARD_FROM_LEVEL = 3;

    const GAP_MIN_START = 60;
    const GAP_MAX_START = 95;
    const GAP_MIN_DROP = 5;
    const GAP_MAX_DROP = 8;
    const GAP_MIN_LIMIT = 45;
    const GAP_MAX_LIMIT = 58;
    const PIT_LANDING_FRAMES = 25;
    const DOUBLE_LANDING_FRAMES = 35;
    const SPECIAL_LEAD_FRAMES = 20;
    const WALL_LEAD_FRAMES = 30;
    const WIDE_PIT_LEAD_FRAMES = 10;
    const WARNING_FRAMES = 40;

    const PATTERN_NEEDS = {
        "duck_bar": ACTION_DUCK,
        "tunnel": ACTION_SINGLE,
        "wall": ACTION_DOUBLE,
        "wide_pit": ACTION_DOUBLE
    };

    const SPIKE_SIZE = 36;
    const DUCK_BAR_BOTTOM = GROUND_Y - 24;
    const DUCK_HEIGHT = 18;
    const DUCK_FAST_FALL = 1.2;
    const COIN_DUCK_Y = GROUND_Y - 10;
    const TUNNEL_BAR_BOTTOM_MIN = 110;
    const TUNNEL_BAR_BOTTOM_MAX = 125;
    const PLATFORM_HEIGHTS = [36, 54, 72];
    const WALL_HEIGHT_MIN = 165;
    const WALL_HEIGHT_MAX = 185;
    const MIN_PIT_WIDTH = 70;
    const COIN_RADIUS = 10;
    const COIN_GROUND_Y = GROUND_Y - PLAYER_SIZE / 2;
    const COIN_AIR_Y = GROUND_Y - PLAYER_SIZE / 2 - 110;
    const COIN_SKY_Y = 100;

    const BG_DARK = "#050711";
    const SURFACE_DARK = "#0E1328";
    const WHITE_SOFT = "#F8FAFC";
    const INDIGO = "#818CF8";
    const AMBER = "#FBBF24";
    const ROSE = "#F43F5E";
    const CYAN = "#22D3EE";
    const VIOLET = "#C084FC";
    const EMERALD = "#34D399";

    const GESTURE_COLORS = [INDIGO, AMBER, ROSE, CYAN, VIOLET, EMERALD];
    const WARNING_TEXTS = ["", "1 ngón!", "2 ngón!", "Lép xuống!"];
    const DISPLAY_FONT = "'Outfit', 'Be Vietnam Pro', system-ui, sans-serif";
    const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // 5 Prism Biomes (tự chuyển sắc tinh tế khi lên cấp)
    const BIOMES = [
        { name: "Ultraviolet", top: "#060818", mid: "#111738", bot: "#1E1B4B", sunA: "#818CF8", sunB: "#EC4899", hillFar: "#12183A", hillMid: "#19204A", hillNear: "#22295B", line: "#818CF8" },
        { name: "Neon Sakura", top: "#0B0718", mid: "#211138", bot: "#3A1548", sunA: "#F43F5E", sunB: "#FBBF24", hillFar: "#1B1237", hillMid: "#271746", hillNear: "#341C55", line: "#FB7185" },
        { name: "Arctic Prism", top: "#050F1A", mid: "#0C2138", bot: "#113652", sunA: "#22D3EE", sunB: "#34D399", hillFar: "#0B2038", hillMid: "#102E4A", hillNear: "#153D5E", line: "#22D3EE" },
        { name: "Solar Flare", top: "#100816", mid: "#281430", bot: "#421D3A", sunA: "#FBBF24", sunB: "#F43F5E", hillFar: "#22122F", hillMid: "#30193F", hillNear: "#40204C", line: "#FBBF24" },
        { name: "Hypernova", top: "#08061A", mid: "#1C1042", bot: "#2A1659", sunA: "#C084FC", sunB: "#22D3EE", hillFar: "#16103C", hillMid: "#221852", hillNear: "#2E2069", line: "#C084FC" }
    ];

    // =================================================================
    //  2. HẬU CẢNH PRISM BOKEH TƯƠNG TÁC (#bg-canvas)
    // =================================================================
    const bgCanvas = document.getElementById("bg-canvas");
    const bgPen = bgCanvas ? bgCanvas.getContext("2d") : null;
    const bgOrbs = [];
    let pointerNormX = 0.5;
    let pointerNormY = 0.5;

    function initAmbientBg() {
        if (!bgCanvas || !bgPen) return;
        const resize = function () {
            bgCanvas.width = window.innerWidth;
            bgCanvas.height = window.innerHeight;
        };
        resize();
        window.addEventListener("resize", resize);
        window.addEventListener("pointermove", function (e) {
            pointerNormX = e.clientX / Math.max(1, window.innerWidth);
            pointerNormY = e.clientY / Math.max(1, window.innerHeight);
        }, { passive: true });

        const palette = [INDIGO, ROSE, CYAN, AMBER, VIOLET];
        for (let i = 0; i < 24; i++) {
            bgOrbs.push({
                x: Math.random(),
                y: Math.random(),
                r: 2 + Math.random() * 5,
                vx: (Math.random() - 0.5) * 0.00018,
                vy: -0.00012 - Math.random() * 0.00022,
                color: palette[i % palette.length],
                phase: Math.random() * Math.PI * 2,
                diamond: i % 3 === 0
            });
        }
    }

    function drawAmbientBg(now) {
        if (!bgCanvas || !bgPen || REDUCED_MOTION) return;
        // Giảm tần suất vẽ khi đang trong màn chơi để 100% GPU cho game canvas
        if (currentScreen === "game" && phase === "playing") return;
        const W = bgCanvas.width;
        const H = bgCanvas.height;
        bgPen.clearRect(0, 0, W, H);

        const pxOffset = (pointerNormX - 0.5) * 28;
        const pyOffset = (pointerNormY - 0.5) * 22;

        // 2 dải lụa ánh sáng cực nhẹ trôi ngang hậu cảnh
        bgPen.save();
        bgPen.globalCompositeOperation = "lighter";
        for (let r = 0; r < 2; r++) {
            const grad = bgPen.createLinearGradient(0, 0, W, H);
            grad.addColorStop(0, r === 0 ? "rgba(99,102,241,0)" : "rgba(34,211,238,0)");
            grad.addColorStop(0.5, r === 0 ? "rgba(236,72,153,0.08)" : "rgba(99,102,241,0.08)");
            grad.addColorStop(1, "rgba(0,0,0,0)");
            bgPen.strokeStyle = grad;
            bgPen.lineWidth = r === 0 ? 110 : 80;
            bgPen.beginPath();
            const baseY = H * (r === 0 ? 0.34 : 0.72) + pyOffset * (r === 0 ? 0.5 : -0.4);
            for (let x = -40; x <= W + 40; x += 60) {
                const y = baseY + Math.sin(x * 0.0032 + now * 0.00045 + r * 2.2) * 44;
                if (x === -40) bgPen.moveTo(x, y);
                else bgPen.lineTo(x, y);
            }
            bgPen.stroke();
        }

        // Hạt tinh thể bokeh trôi nhẹ
        for (const orb of bgOrbs) {
            orb.x += orb.vx;
            orb.y += orb.vy;
            if (orb.y < -0.05) { orb.y = 1.05; orb.x = Math.random(); }
            if (orb.x < -0.05) orb.x = 1.05;
            if (orb.x > 1.05) orb.x = -0.05;

            const x = orb.x * W + pxOffset * (orb.r / 5);
            const y = orb.y * H + pyOffset * (orb.r / 5);
            const alpha = 0.22 + 0.34 * Math.abs(Math.sin(now * 0.0012 + orb.phase));
            bgPen.globalAlpha = alpha;
            bgPen.fillStyle = orb.color;
            if (orb.diamond) {
                bgPen.save();
                bgPen.translate(x, y);
                bgPen.rotate(Math.PI / 4 + now * 0.0004);
                bgPen.fillRect(-orb.r, -orb.r, orb.r * 2, orb.r * 2);
                bgPen.restore();
            } else {
                bgPen.beginPath();
                bgPen.arc(x, y, orb.r, 0, Math.PI * 2);
                bgPen.fill();
            }
        }
        bgPen.restore();
    }

    // =================================================================
    //  3. PRE-BAKED GLOW SPRITE CACHE (0ms CHI PHÍ PHÁT SÁNG TẠI 60 FPS)
    // =================================================================
    const glowSpriteCache = {};
    function getGlowSprite(color) {
        if (glowSpriteCache[color]) return glowSpriteCache[color];
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 128;
        const g = c.getContext("2d");
        const rad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
        rad.addColorStop(0, color + "BB");
        rad.addColorStop(0.35, color + "44");
        rad.addColorStop(1, color + "00");
        g.fillStyle = rad;
        g.fillRect(0, 0, 128, 128);
        glowSpriteCache[color] = c;
        return c;
    }

    // =================================================================
    //  4. BÀN TAY 21 ĐIỂM MẪU (SVG & HERO HOLOGRAPHIC VISUALIZER)
    // =================================================================
    const POSE_FIST = [
        [0.50, 0.90], [0.37, 0.82], [0.29, 0.70], [0.36, 0.60], [0.48, 0.58],
        [0.34, 0.47], [0.33, 0.36], [0.37, 0.40], [0.38, 0.47],
        [0.46, 0.45], [0.46, 0.33], [0.50, 0.37], [0.51, 0.45],
        [0.58, 0.46], [0.59, 0.35], [0.62, 0.39], [0.62, 0.46],
        [0.68, 0.51], [0.70, 0.41], [0.72, 0.45], [0.71, 0.51]
    ];
    const POSE_ONE = [
        [0.50, 0.90], [0.37, 0.82], [0.29, 0.70], [0.36, 0.60], [0.47, 0.57],
        [0.36, 0.47], [0.35, 0.31], [0.345, 0.20], [0.34, 0.09],
        [0.46, 0.45], [0.46, 0.33], [0.50, 0.37], [0.51, 0.45],
        [0.58, 0.46], [0.59, 0.35], [0.62, 0.39], [0.62, 0.46],
        [0.68, 0.51], [0.70, 0.41], [0.72, 0.45], [0.71, 0.51]
    ];
    const POSE_PALM = [
        [0.50, 0.90], [0.36, 0.82], [0.26, 0.72], [0.18, 0.62], [0.11, 0.53],
        [0.37, 0.51], [0.34, 0.36], [0.32, 0.25], [0.30, 0.15],
        [0.48, 0.49], [0.48, 0.31], [0.48, 0.19], [0.48, 0.08],
        [0.59, 0.51], [0.62, 0.35], [0.64, 0.24], [0.66, 0.15],
        [0.69, 0.57], [0.75, 0.46], [0.79, 0.38], [0.83, 0.30]
    ];
    const POSE_PEACE = [
        [0.50, 0.90], [0.37, 0.82], [0.29, 0.70], [0.36, 0.60], [0.47, 0.57],
        [0.37, 0.47], [0.33, 0.31], [0.31, 0.20], [0.29, 0.09],
        [0.47, 0.46], [0.51, 0.30], [0.54, 0.19], [0.57, 0.08],
        [0.58, 0.46], [0.59, 0.35], [0.62, 0.39], [0.62, 0.46],
        [0.68, 0.51], [0.70, 0.41], [0.72, 0.45], [0.71, 0.51]
    ];
    const POSE_LIKE = [
        [0.64, 0.88], [0.55, 0.72], [0.50, 0.55], [0.48, 0.38], [0.47, 0.22],
        [0.44, 0.56], [0.30, 0.56], [0.30, 0.64], [0.38, 0.64],
        [0.46, 0.64], [0.31, 0.66], [0.31, 0.73], [0.39, 0.73],
        [0.48, 0.72], [0.33, 0.75], [0.33, 0.81], [0.41, 0.81],
        [0.51, 0.79], [0.38, 0.83], [0.38, 0.88], [0.45, 0.88]
    ];
    const POSE_DISLIKE = POSE_LIKE.map(function (pt) { return [pt[0], 1 - pt[1]]; });
    const POSES = [POSE_FIST, POSE_ONE, POSE_PEACE, POSE_PALM, POSE_DISLIKE, POSE_LIKE];

    const HAND_BONES = [
        [0, 1], [1, 2], [2, 3], [3, 4],
        [0, 5], [5, 6], [6, 7], [7, 8],
        [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16],
        [13, 17], [17, 18], [18, 19], [19, 20],
        [0, 17]
    ];
    const PALM_OUTLINE = [0, 1, 2, 5, 9, 13, 17];
    const TIP_INDICES = [4, 8, 12, 16, 20];

    function handGlyphSvg(pose, fillColor, darkStroke) {
        let palmPoints = "";
        for (const index of PALM_OUTLINE) {
            palmPoints += (pose[index][0] * 100) + "," + (pose[index][1] * 100) + " ";
        }
        let bones = "";
        for (const bone of HAND_BONES) {
            const a = pose[bone[0]];
            const b = pose[bone[1]];
            bones += "M" + (a[0] * 100) + " " + (a[1] * 100) + "L" + (b[0] * 100) + " " + (b[1] * 100);
        }
        const strokeCol = darkStroke || "#080B1A";
        let svg = "<svg viewBox='0 0 100 100' aria-hidden='true' stroke-linecap='round' stroke-linejoin='round'>";
        svg += "<polygon points='" + palmPoints + "' fill='" + strokeCol + "' stroke='" + strokeCol + "' stroke-width='16'/>";
        svg += "<path d='" + bones + "' fill='none' stroke='" + strokeCol + "' stroke-width='16'/>";
        svg += "<polygon points='" + palmPoints + "' fill='" + fillColor + "' stroke='" + fillColor + "' stroke-width='10'/>";
        svg += "<path d='" + bones + "' fill='none' stroke='" + fillColor + "' stroke-width='10'/>";
        return svg + "</svg>";
    }

    function traceHand(context, points, x, y, size) {
        context.beginPath();
        for (let i = 0; i < PALM_OUTLINE.length; i++) {
            const p = points[PALM_OUTLINE[i]];
            if (i === 0) context.moveTo(x + p[0] * size, y + p[1] * size);
            else context.lineTo(x + p[0] * size, y + p[1] * size);
        }
        context.closePath();
        for (const bone of HAND_BONES) {
            const a = points[bone[0]];
            const b = points[bone[1]];
            context.moveTo(x + a[0] * size, y + a[1] * size);
            context.lineTo(x + b[0] * size, y + b[1] * size);
        }
    }

    function drawHandIllustration(context, points, x, y, size, accentColor, showSkeleton, now) {
        context.save();
        context.lineCap = "round";
        context.lineJoin = "round";

        traceHand(context, points, x, y, size);
        context.strokeStyle = "rgba(5, 7, 17, 0.92)";
        context.lineWidth = 0.16 * size;
        context.stroke();
        context.fillStyle = "rgba(12, 16, 35, 0.94)";
        context.fill();

        if (showSkeleton) {
            const fillGrad = context.createLinearGradient(x, y, x, y + size);
            fillGrad.addColorStop(0, accentColor + "2E");
            fillGrad.addColorStop(1, "rgba(99, 102, 241, 0.12)");
            context.strokeStyle = accentColor + "30";
            context.lineWidth = 0.105 * size;
            context.stroke();
            context.fillStyle = fillGrad;
            context.fill();

            // Khung xương phát sáng
            context.beginPath();
            for (const bone of HAND_BONES) {
                const a = points[bone[0]];
                const b = points[bone[1]];
                context.moveTo(x + a[0] * size, y + a[1] * size);
                context.lineTo(x + b[0] * size, y + b[1] * size);
            }
            context.strokeStyle = accentColor;
            context.lineWidth = 0.021 * size;
            context.stroke();

            const pulse = now ? (0.5 + 0.5 * Math.sin(now * 0.005)) : 0.6;
            const sprite = getGlowSprite(accentColor);
            for (let i = 0; i < points.length; i++) {
                const p = points[i];
                const px = x + p[0] * size;
                const py = y + p[1] * size;
                const isTip = TIP_INDICES.indexOf(i) !== -1;
                if (isTip) {
                    const gr = size * (0.075 + pulse * 0.018);
                    context.drawImage(sprite, px - gr, py - gr, gr * 2, gr * 2);
                }
                context.beginPath();
                context.arc(px, py, (isTip ? 0.023 : 0.015) * size, 0, Math.PI * 2);
                context.fillStyle = isTip ? WHITE_SOFT : accentColor;
                context.fill();
            }
        } else {
            context.strokeStyle = accentColor;
            context.lineWidth = 0.105 * size;
            context.stroke();
            context.fillStyle = accentColor;
            context.fill();
        }
        context.restore();
    }

    function drawLiveSkeleton(context, points, bbox, handConf, color, fingerStates, width) {
        context.save();
        if (bbox && bbox.length === 4) {
            const x1 = bbox[0] * context.canvas.width;
            const y1 = bbox[1] * context.canvas.height;
            const x2 = bbox[2] * context.canvas.width;
            const y2 = bbox[3] * context.canvas.height;
            const corner = Math.max(12, Math.min(24, (x2 - x1) * 0.22));

            context.strokeStyle = color;
            context.lineWidth = 2.5;
            context.beginPath();
            context.moveTo(x1, y1 + corner); context.lineTo(x1, y1); context.lineTo(x1 + corner, y1);
            context.moveTo(x2 - corner, y1); context.lineTo(x2, y1); context.lineTo(x2, y1 + corner);
            context.moveTo(x1, y2 - corner); context.lineTo(x1, y2); context.lineTo(x1 + corner, y2);
            context.moveTo(x2 - corner, y2); context.lineTo(x2, y2); context.lineTo(x2, y2 - corner);
            context.stroke();
        }

        context.lineCap = "round";
        context.lineJoin = "round";
        context.beginPath();
        for (const bone of HAND_BONES) {
            const a = points[bone[0]];
            const b = points[bone[1]];
            context.moveTo(a[0], a[1]);
            context.lineTo(b[0], b[1]);
        }
        context.strokeStyle = "rgba(5, 7, 17, 0.78)";
        context.lineWidth = width + 3;
        context.stroke();

        context.strokeStyle = color;
        context.lineWidth = width;
        context.stroke();

        for (let i = 0; i < points.length; i++) {
            const pt = points[i];
            const tipIdx = TIP_INDICES.indexOf(i);
            const isExtendedTip = tipIdx !== -1 && fingerStates && fingerStates[tipIdx] === 1;
            context.beginPath();
            context.arc(pt[0], pt[1], isExtendedTip ? width * 1.18 : width * 0.72, 0, Math.PI * 2);
            context.fillStyle = isExtendedTip ? CYAN : WHITE_SOFT;
            context.fill();
            context.lineWidth = 1.6;
            context.strokeStyle = BG_DARK;
            context.stroke();
        }
        context.restore();
    }

    function blendPoses(poseA, poseB, amount) {
        const result = [];
        for (let i = 0; i < poseA.length; i++) {
            result.push([
                poseA[i][0] + (poseB[i][0] - poseA[i][0]) * amount,
                poseA[i][1] + (poseB[i][1] - poseA[i][1]) * amount
            ]);
        }
        return result;
    }

    function easeInOut(t) {
        return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    // =================================================================
    //  5. TIỆN ÍCH
    // =================================================================
    function randomInt(low, high) { return low + Math.floor(Math.random() * (high - low + 1)); }
    function randomChoice(list) { return list[Math.floor(Math.random() * list.length)]; }
    function makeRect(x, y, width, height) { return { x: x, y: y, width: width, height: height }; }
    function inflateRect(rect, dx, dy) { return makeRect(rect.x - dx / 2, rect.y - dy / 2, rect.width + dx, rect.height + dy); }
    function rectsOverlap(a, b) {
        return !(a.x >= b.x + b.width || a.x + a.width <= b.x || a.y >= b.y + b.height || a.y + a.height <= b.y);
    }
    function readStorage(key, fallback) {
        try { const v = window.localStorage.getItem(key); return v === null ? fallback : v; } catch (e) { return fallback; }
    }
    function writeStorage(key, value) {
        try { window.localStorage.setItem(key, value); } catch (e) {}
    }

    // =================================================================
    //  6. LOGIC GAME GỐC (GIỮ NGUYÊN 100% VẬT LÝ & HITBOX)
    // =================================================================
    class Player {
        constructor() {
            this.y = GROUND_Y - PLAYER_SIZE;
            this.velocity = 0;
            this.onGround = true;
            this.angle = 0;
            this.airFrames = 0;
            this.jumped = false;
            this.doublePending = false;
            this.doubleUsed = false;
            this.doubleFlash = 0;
            this.ducking = false;
            this.squashX = 1;
            this.squashY = 1;
            this.trail = [];
        }
        isDucked() { return this.ducking && this.onGround; }
        canGroundJump() { return this.onGround || (!this.jumped && this.airFrames <= COYOTE_FRAMES); }
        tryJump() {
            if (this.canGroundJump()) {
                this.velocity = JUMP_STRENGTH;
                this.onGround = false;
                this.jumped = true;
                this.squashX = 0.80;
                this.squashY = 1.24;
                return true;
            }
            return false;
        }
        requestDouble() { if (!this.doubleUsed) this.doublePending = true; }
        getBottom() { return this.y + PLAYER_SIZE; }
        getRect() {
            if (this.isDucked()) return makeRect(PLAYER_X, Math.trunc(this.y) + PLAYER_SIZE - DUCK_HEIGHT, PLAYER_SIZE, DUCK_HEIGHT);
            return makeRect(PLAYER_X, Math.trunc(this.y), PLAYER_SIZE, PLAYER_SIZE);
        }
        getHitbox() { return inflateRect(this.getRect(), -10, -10); }
    }

    class Obstacle {
        constructor(kind, x, width, height, needs) {
            this.kind = kind;
            this.x = x;
            this.width = width;
            this.height = height;
            this.needs = needs === undefined ? null : needs;
        }
        update(speed) { this.x -= speed; }
        getTop() { return GROUND_Y - this.height; }
        getRect() {
            const x = Math.trunc(this.x);
            if (this.kind === "ceiling") return makeRect(x, 0, this.width, this.height);
            if (this.kind === "pit") return makeRect(x, GROUND_Y - 2, this.width, SCREEN_HEIGHT - GROUND_Y + 2);
            return makeRect(x, GROUND_Y - this.height, this.width, this.height);
        }
        getHitbox() {
            const rect = this.getRect();
            if (this.kind === "spike") {
                const centerX = rect.x + rect.width / 2;
                return makeRect(centerX - 7, GROUND_Y - 24, 14, 24);
            }
            return inflateRect(rect, -6, -6);
        }
    }

    class Coin {
        constructor(x, y) { this.x = x; this.y = y; this.collected = false; }
        update(speed) { this.x -= speed; }
        getRect() { return makeRect(Math.trunc(this.x) - COIN_RADIUS, this.y - COIN_RADIUS, COIN_RADIUS * 2, COIN_RADIUS * 2); }
    }

    function makeSpikes(x, count, needs) {
        const list = [];
        for (let i = 0; i < count; i++) list.push(new Obstacle("spike", x + i * SPIKE_SIZE, SPIKE_SIZE, SPIKE_SIZE, needs));
        return list;
    }

    function makeSmallPit(x, speed, level) {
        const maxFrames = Math.min(18, 14 + level);
        const width = Math.max(MIN_PIT_WIDTH, Math.trunc(speed * randomInt(10, maxFrames)));
        return new Obstacle("pit", x, width, 0);
    }

    function choosePattern(level) {
        const choices = ["spikes", "spikes", "small_pit", "small_pit", "platform", "free_coins", "sky_coins"];
        if (level >= SPECIAL_FROM_LEVEL) choices.push("duck_bar", "duck_bar", "tunnel", "tunnel", "wall", "wall");
        if (level >= HARD_FROM_LEVEL) choices.push("wide_pit", "wide_pit", "stairs", "platform_pit", "pit_spikes");
        return randomChoice(choices);
    }

    function spawnPattern(x, level, speed, pattern) {
        const obstacles = [];
        const coins = [];
        let width = 0;
        if (pattern === "spikes") {
            const count = level >= HARD_FROM_LEVEL ? randomInt(1, 3) : randomInt(1, 2);
            obstacles.push.apply(obstacles, makeSpikes(x, count));
            width = count * SPIKE_SIZE;
            coins.push(new Coin(x + Math.trunc(width / 2), COIN_AIR_Y));
        } else if (pattern === "small_pit") {
            const pit = makeSmallPit(x, speed, level);
            obstacles.push(pit);
            coins.push(new Coin(x + Math.trunc(pit.width / 2), COIN_AIR_Y));
            width = pit.width + Math.trunc(speed * PIT_LANDING_FRAMES);
        } else if (pattern === "platform") {
            const height = randomChoice(PLATFORM_HEIGHTS);
            width = Math.trunc(speed * randomInt(15, 30));
            obstacles.push(new Obstacle("platform", x, width, height));
            for (let cx = x + 30; cx < x + width - 20; cx += 50) coins.push(new Coin(cx, GROUND_Y - height - PLAYER_SIZE / 2));
        } else if (pattern === "duck_bar") {
            const lead = Math.trunc(speed * SPECIAL_LEAD_FRAMES);
            const barWidth = randomInt(90, 180) + Math.trunc(speed * 5);
            obstacles.push(new Obstacle("ceiling", x + lead, barWidth, DUCK_BAR_BOTTOM, ACTION_DUCK));
            for (let cx = x + lead + 20; cx < x + lead + barWidth - 10; cx += 45) coins.push(new Coin(cx, COIN_DUCK_Y));
            width = lead + barWidth + Math.trunc(speed * 10);
        } else if (pattern === "tunnel") {
            const lead = Math.trunc(speed * SPECIAL_LEAD_FRAMES);
            const overhang = Math.trunc(speed * 25);
            const count = level >= 4 ? randomInt(1, 3) : randomInt(1, 2);
            const spikesX = x + lead + overhang;
            obstacles.push.apply(obstacles, makeSpikes(spikesX, count, ACTION_SINGLE));
            const spikesEnd = spikesX + count * SPIKE_SIZE;
            const barBottom = randomInt(TUNNEL_BAR_BOTTOM_MIN, TUNNEL_BAR_BOTTOM_MAX);
            const barWidth = spikesEnd + overhang - (x + lead);
            obstacles.push(new Obstacle("ceiling", x + lead, barWidth, barBottom, ACTION_SINGLE));
            coins.push(new Coin(Math.trunc((spikesX + spikesEnd) / 2), COIN_AIR_Y));
            width = lead + barWidth;
        } else if (pattern === "wall") {
            const lead = Math.trunc(speed * WALL_LEAD_FRAMES);
            const wallX = x + lead;
            const height = randomInt(WALL_HEIGHT_MIN, WALL_HEIGHT_MAX);
            const wallWidth = Math.trunc(speed * randomInt(30, 40));
            obstacles.push(new Obstacle("platform", wallX, wallWidth, height, ACTION_DOUBLE));
            for (let cx = wallX + 40; cx < wallX + wallWidth - 20; cx += 50) coins.push(new Coin(cx, GROUND_Y - height - PLAYER_SIZE / 2));
            width = lead + wallWidth + Math.trunc(speed * DOUBLE_LANDING_FRAMES);
        } else if (pattern === "wide_pit") {
            const lead = Math.trunc(speed * WIDE_PIT_LEAD_FRAMES);
            const pitX = x + lead;
            const pitWidth = Math.trunc(speed * randomInt(42, 46)) + 30;
            obstacles.push(new Obstacle("pit", pitX, pitWidth, 0, ACTION_DOUBLE));
            const coinX = pitX + Math.trunc(pitWidth / 3);
            for (let i = 0; i < 3; i++) coins.push(new Coin(coinX + i * Math.trunc(speed * 5), COIN_SKY_Y));
            width = lead + pitWidth + Math.trunc(speed * DOUBLE_LANDING_FRAMES);
        } else if (pattern === "stairs") {
            const lowW = Math.trunc(speed * randomInt(44, 52));
            const highW = Math.trunc(speed * randomInt(20, 30));
            obstacles.push(new Obstacle("platform", x, lowW, 36));
            obstacles.push(new Obstacle("platform", x + lowW, highW, 72));
            coins.push(new Coin(x + lowW + Math.trunc(highW / 2), GROUND_Y - 72 - PLAYER_SIZE / 2));
            width = lowW + highW;
        } else if (pattern === "platform_pit") {
            const height = randomChoice(PLATFORM_HEIGHTS);
            const pW = Math.trunc(speed * randomInt(32, 40));
            obstacles.push(new Obstacle("platform", x, pW, height));
            const pit = makeSmallPit(x + pW, speed, level);
            obstacles.push(pit);
            coins.push(new Coin(x + pW + Math.trunc(pit.width / 2), COIN_AIR_Y));
            width = pW + pit.width + Math.trunc(speed * PIT_LANDING_FRAMES);
        } else if (pattern === "pit_spikes") {
            const pit = makeSmallPit(x, speed, level);
            obstacles.push(pit);
            const spikesX = x + pit.width + Math.trunc(speed * 45);
            const count = randomInt(1, 2);
            obstacles.push.apply(obstacles, makeSpikes(spikesX, count));
            width = spikesX + count * SPIKE_SIZE - x;
        } else if (pattern === "sky_coins") {
            const count = randomInt(3, 4);
            for (let i = 0; i < count; i++) coins.push(new Coin(x + i * Math.trunc(speed * 5), COIN_SKY_Y));
            width = count * Math.trunc(speed * 5) + Math.trunc(speed * DOUBLE_LANDING_FRAMES);
        } else {
            const count = randomInt(3, 5);
            const coinY = Math.random() < 0.5 ? COIN_GROUND_Y : COIN_AIR_Y;
            for (let i = 0; i < count; i++) coins.push(new Coin(x + i * 40, coinY));
            width = count * 40;
        }
        return { obstacles: obstacles, coins: coins, width: width };
    }

    function getGapFrames(level) {
        const minF = Math.max(GAP_MIN_LIMIT, GAP_MIN_START - (level - 1) * GAP_MIN_DROP);
        const maxF = Math.max(GAP_MAX_LIMIT, GAP_MAX_START - (level - 1) * GAP_MAX_DROP);
        return randomInt(minF, maxF);
    }

    class Game {
        constructor() {
            this.player = new Player();
            this.obstacles = [];
            this.coins = [];
            this.distance = 0;
            this.coinCount = 0;
            this.gameOver = false;
            this.crashCause = null;
            this.distanceToNext = 300;
            this.nextPattern = choosePattern(1);
            this.events = [];
        }
        getScore() { return Math.trunc(this.distance / DISTANCE_PER_POINT) + this.coinCount * COIN_POINTS; }
        getLevel() { return 1 + Math.floor(this.getScore() / POINTS_PER_LEVEL); }
        getSpeed() { return Math.min(MAX_SPEED, START_SPEED * Math.pow(SPEED_GROWTH, this.getLevel() - 1)); }
        feetOverPit(feetLeft, feetRight) {
            for (const o of this.obstacles) {
                if (o.kind === "pit" && o.x <= feetLeft && feetRight <= o.x + o.width) return true;
            }
            return false;
        }
        findLandingTop(previousBottom, newBottom) {
            const feetLeft = PLAYER_X + FEET_MARGIN;
            const feetRight = PLAYER_X + PLAYER_SIZE - FEET_MARGIN;
            const candidateTops = [];
            if (!this.feetOverPit(feetLeft, feetRight)) candidateTops.push(GROUND_Y);
            for (const o of this.obstacles) {
                if (o.kind === "platform" && feetRight > o.x && feetLeft < o.x + o.width) candidateTops.push(o.getTop());
            }
            let bestTop = null;
            for (const top of candidateTops) {
                if (previousBottom <= top + LAND_TOLERANCE && newBottom >= top) {
                    if (bestTop === null || top < bestTop) bestTop = top;
                }
            }
            return bestTop;
        }
        applyAction(action) {
            const p = this.player;
            const wasDucked = p.isDucked();
            p.ducking = action === ACTION_DUCK;
            if (p.isDucked() && !wasDucked) this.events.push({ type: "duck" });
            if (p.ducking && !p.onGround && p.velocity < 14) p.velocity += DUCK_FAST_FALL;
            if (action === ACTION_SINGLE || action === ACTION_DOUBLE) {
                if (p.tryJump()) this.events.push({ type: "jump" });
            }
            if (action === ACTION_DOUBLE) p.requestDouble();
        }
        updatePlayer() {
            const p = this.player;
            const prevBottom = p.getBottom();
            if (p.doublePending && !p.onGround && p.velocity >= 0) {
                p.velocity = DOUBLE_JUMP_STRENGTH;
                p.doublePending = false;
                p.doubleUsed = true;
                p.doubleFlash = 16;
                p.squashX = 0.76;
                p.squashY = 1.28;
                this.events.push({ type: "double" });
            }
            p.velocity += GRAVITY;
            p.y += p.velocity;
            if (p.y < 0) { p.y = 0; if (p.velocity < 0) p.velocity = 0; }
            if (p.doubleFlash > 0) p.doubleFlash -= 1;

            p.squashX += (1 - p.squashX) * 0.22;
            p.squashY += (1 - p.squashY) * 0.22;

            const landingTop = this.findLandingTop(prevBottom, p.getBottom());
            if (landingTop !== null) {
                p.y = landingTop - PLAYER_SIZE;
                const wasFlying = !p.onGround;
                const fallSpeed = p.velocity;
                p.velocity = 0;
                if (wasFlying) {
                    p.angle = Math.round(p.angle / 90) * 90;
                    if (fallSpeed > 4) {
                        p.squashX = 1.26;
                        p.squashY = 0.76;
                        this.events.push({ type: "land", y: landingTop });
                    }
                }
                p.onGround = true;
                p.airFrames = 0;
                p.jumped = false;
                p.doublePending = false;
                p.doubleUsed = false;
            } else {
                p.onGround = false;
                p.airFrames += 1;
                p.angle -= SPIN_SPEED;
            }

            const rect = p.getRect();
            const speed = this.getSpeed();
            for (const t of p.trail) t.x -= speed;
            p.trail.push({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, duck: p.isDucked(), dbl: p.doubleUsed });
            if (p.trail.length > 18) p.trail.shift();
        }
        getWarning() {
            const speed = this.getSpeed();
            if (this.nextPattern in PATTERN_NEEDS && this.distanceToNext < speed * WARNING_FRAMES) return PATTERN_NEEDS[this.nextPattern];
            for (const o of this.obstacles) {
                if (o.needs !== null && o.x > SCREEN_WIDTH - 80) return o.needs;
            }
            return null;
        }
        step(action) {
            const levelBefore = this.getLevel();
            this.applyAction(action);
            this.moveWorld();
            this.updatePlayer();
            this.collectCoins();
            const cause = this.findCrash();
            if (cause !== null) {
                this.gameOver = true;
                this.crashCause = cause;
                this.events.push({ type: "crash" });
            }
            if (this.getLevel() > levelBefore) this.events.push({ type: "level", level: this.getLevel() });
        }
        moveWorld() {
            const speed = this.getSpeed();
            for (const o of this.obstacles) o.update(speed);
            for (const c of this.coins) c.update(speed);
            this.distance += speed;
            this.distanceToNext -= speed;
            if (this.distanceToNext <= 0) {
                const level = this.getLevel();
                const res = spawnPattern(SCREEN_WIDTH, level, speed, this.nextPattern);
                this.obstacles.push.apply(this.obstacles, res.obstacles);
                this.coins.push.apply(this.coins, res.coins);
                this.distanceToNext = res.width + getGapFrames(level) * speed;
                this.nextPattern = choosePattern(level);
            }
            this.obstacles = this.obstacles.filter(function (o) { return o.x + o.width > 0; });
            this.coins = this.coins.filter(function (c) { return c.x + COIN_RADIUS > 0 && !c.collected; });
        }
        collectCoins() {
            const pRect = this.player.getRect();
            for (const c of this.coins) {
                if (!c.collected && rectsOverlap(pRect, c.getRect())) {
                    c.collected = true;
                    this.coinCount += 1;
                    this.events.push({ type: "coin", x: c.x, y: c.y });
                }
            }
        }
        findCrash() {
            const pHit = this.player.getHitbox();
            for (const o of this.obstacles) {
                if (o.kind === "spike" || o.kind === "ceiling") {
                    if (rectsOverlap(pHit, o.getHitbox())) return { kind: o.kind, needs: o.needs };
                } else if (o.kind === "platform") {
                    if (rectsOverlap(pHit, o.getRect())) return { kind: "platform", needs: o.needs };
                }
            }
            if (this.player.getBottom() > GROUND_Y + FALL_DEATH_DEPTH) {
                let needs = null;
                for (const o of this.obstacles) {
                    if (o.kind === "pit" && o.x < PLAYER_X + PLAYER_SIZE && o.x + o.width > PLAYER_X) needs = o.needs;
                }
                return { kind: "pit", needs: needs };
            }
            return null;
        }
    }

    function describeCrash(cause) {
        if (cause.needs === ACTION_DUCK) return { title: "Va phải thanh chắn thấp", tip: "Gặp thanh màu xanh ngọc thì xòe cả bàn tay để lép xuống chui qua.", ink: CYAN };
        if (cause.needs === ACTION_SINGLE) return { title: "Kẹt trong đường hầm", tip: "Đường hầm màu vàng chỉ vừa cú nhảy đơn. Giơ 1 ngón, đừng giơ 2 ngón.", ink: AMBER };
        if (cause.needs === ACTION_DOUBLE && cause.kind === "pit") return { title: "Rơi xuống hố rộng", tip: "Hố viền hồng rộng hơn cú nhảy đơn. Giơ 2 ngón để nhảy đôi.", ink: ROSE };
        if (cause.needs === ACTION_DOUBLE) return { title: "Đâm vào tường cao", tip: "Tường màu hồng cao hơn cú nhảy đơn. Giơ 2 ngón để nhảy đôi.", ink: ROSE };
        if (cause.kind === "pit") return { title: "Rơi xuống hố", tip: "Giơ 1 ngón ngay trước mép hố để nhảy qua.", ink: INDIGO };
        if (cause.kind === "platform") return { title: "Đâm vào cạnh bục", tip: "Giơ 1 ngón sớm hơn một chút để đáp lên mặt bục.", ink: INDIGO };
        return { title: "Chạm gai", tip: "Giơ 1 ngón để nhảy qua gai.", ink: INDIGO };
    }

    // =================================================================
    //  7. ÂM THANH WEB AUDIO
    // =================================================================
    const sound = {
        enabled: readStorage("prismDashSound", "on") === "on",
        context: null,
        prepare: function () {
            if (this.context === null) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                this.context = new AC();
            }
            if (this.context.state === "suspended") this.context.resume();
        },
        tone: function (f0, f1, dur, wave, vol, delay) {
            if (!this.enabled || this.context === null) return;
            const now = this.context.currentTime + (delay || 0);
            const osc = this.context.createOscillator();
            const gain = this.context.createGain();
            osc.type = wave;
            osc.frequency.setValueAtTime(f0, now);
            osc.frequency.exponentialRampToValueAtTime(f1, now + dur);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain);
            gain.connect(this.context.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
        },
        play: function (name) {
            if (name === "jump") this.tone(460, 860, 0.11, "triangle", 0.06);
            else if (name === "double") this.tone(640, 1260, 0.14, "triangle", 0.065);
            else if (name === "coin") this.tone(1240, 1860, 0.09, "sine", 0.075);
            else if (name === "crash") this.tone(210, 40, 0.42, "sawtooth", 0.075);
            else if (name === "level") {
                this.tone(523, 523, 0.08, "triangle", 0.07, 0);
                this.tone(659, 659, 0.08, "triangle", 0.07, 0.08);
                this.tone(784, 1046, 0.19, "triangle", 0.08, 0.16);
            } else if (name === "tick") this.tone(720, 720, 0.06, "sine", 0.055);
            else if (name === "go") this.tone(880, 1360, 0.18, "triangle", 0.075);
            else if (name === "duck") this.tone(330, 175, 0.09, "triangle", 0.045);
            else if (name === "step") this.tone(660, 1020, 0.12, "triangle", 0.06);
        }
    };

    // =================================================================
    //  8. ĐỒ HỌA CANVAS GAME (PRISM NOVA SYNTH-ARCADE - 60 FPS MƯỢT)
    // =================================================================
    const stage = document.getElementById("stage");
    const gameCanvas = document.getElementById("game-canvas");
    const pen = gameCanvas.getContext("2d");
    let renderScale = 1;

    function resizeGameCanvas() {
        const ratio = window.devicePixelRatio || 1;
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (w === 0 || h === 0) return;
        gameCanvas.width = Math.round(w * ratio);
        gameCanvas.height = Math.round(h * ratio);
        renderScale = gameCanvas.width / SCREEN_WIDTH;
    }

    window.addEventListener("resize", resizeGameCanvas);
    if (window.ResizeObserver !== undefined) {
        new ResizeObserver(resizeGameCanvas).observe(stage);
    }

    // Sao nền + tinh thể hình học lơ lửng tạo chiều sâu không gian
    const ambientStars = [];
    for (let i = 0; i < 36; i++) {
        ambientStars.push({
            x: (i * 97) % SCREEN_WIDTH,
            y: 16 + ((i * 53) % (GROUND_Y - 115)),
            r: 0.85 + (i % 3) * 0.65,
            phase: i * 0.9
        });
    }
    const floatingPrisms = [];
    for (let i = 0; i < 7; i++) {
        floatingPrisms.push({
            x: 80 + i * 125,
            y: 52 + (i % 3) * 58,
            size: 10 + (i % 3) * 5,
            speed: 0.12 + (i % 3) * 0.06,
            phase: i * 1.4
        });
    }

    function hillHeight(worldX, seed) {
        return 30 * Math.sin(worldX * 0.0056 + seed) + 18 * Math.sin(worldX * 0.0128 + seed * 2.1) + 9 * Math.sin(worldX * 0.027 + seed * 0.7);
    }

    function drawHills(scroll, parallax, baseY, seed, fillColor, rimColor) {
        const offset = scroll * parallax;
        pen.beginPath();
        pen.moveTo(0, GROUND_Y);
        for (let x = 0; x <= SCREEN_WIDTH; x += 24) {
            pen.lineTo(x, baseY - hillHeight(x + offset, seed));
        }
        pen.lineTo(SCREEN_WIDTH, GROUND_Y);
        pen.closePath();
        pen.fillStyle = fillColor;
        pen.fill();
        if (rimColor) {
            pen.save();
            pen.strokeStyle = rimColor;
            pen.globalAlpha = 0.28;
            pen.lineWidth = 1.5;
            pen.stroke();
            pen.restore();
        }
    }

    function drawPrismSun(pal, now) {
        const cx = 635;
        const cy = 152;
        const r = 64;
        pen.save();
        // Hào quang lớn dùng glow sprite
        const glow = getGlowSprite(pal.sunA);
        pen.globalAlpha = 0.55;
        pen.drawImage(glow, cx - 175, cy - 175, 350, 350);
        pen.globalAlpha = 1;

        // Mặt trời lăng kính chuyển sắc có đường cắt ngang synthwave tinh tế
        const sunGrad = pen.createLinearGradient(cx, cy - r, cx, cy + r);
        sunGrad.addColorStop(0, WHITE_SOFT);
        sunGrad.addColorStop(0.28, pal.sunB);
        sunGrad.addColorStop(1, pal.sunA);
        pen.save();
        pen.beginPath();
        pen.arc(cx, cy, r, 0, Math.PI * 2);
        pen.clip();
        pen.fillStyle = sunGrad;
        pen.fillRect(cx - r, cy - r, r * 2, r * 2);
        // 4 khe ngang thanh mảnh phía dưới đĩa mặt trời
        pen.fillStyle = pal.mid;
        pen.globalAlpha = 0.65;
        for (let i = 0; i < 4; i++) {
            const sy = cy + 12 + i * 13;
            pen.fillRect(cx - r, sy, r * 2, 2.5 + i * 1.1);
        }
        pen.restore();

        // Vòng quỹ đạo siêu mảnh quanh mặt trời
        pen.strokeStyle = pal.sunA;
        pen.globalAlpha = 0.22;
        pen.lineWidth = 1.2;
        pen.beginPath();
        pen.arc(cx, cy, r + 14 + (REDUCED_MOTION ? 0 : Math.sin(now * 0.0018) * 2), 0, Math.PI * 2);
        pen.stroke();
        pen.restore();
    }

    function drawBackground(scroll, level, now) {
        const pal = BIOMES[(level - 1) % BIOMES.length];
        const sky = pen.createLinearGradient(0, 0, 0, GROUND_Y);
        sky.addColorStop(0, pal.top);
        sky.addColorStop(0.58, pal.mid);
        sky.addColorStop(1, pal.bot);
        pen.fillStyle = sky;
        pen.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

        drawPrismSun(pal, now);

        // Sao lấp lánh nhẹ
        pen.fillStyle = WHITE_SOFT;
        for (const s of ambientStars) {
            const sx = (s.x - scroll * 0.05) % SCREEN_WIDTH;
            const px = sx < 0 ? sx + SCREEN_WIDTH : sx;
            pen.globalAlpha = REDUCED_MOTION ? 0.35 : 0.2 + 0.36 * Math.abs(Math.sin(now * 0.0018 + s.phase));
            pen.beginPath();
            pen.arc(px, s.y, s.r, 0, Math.PI * 2);
            pen.fill();
        }

        // Tinh thể hình thoi trôi nhẹ
        pen.strokeStyle = pal.line;
        pen.lineWidth = 1.2;
        for (const fp of floatingPrisms) {
            const fx = (fp.x - scroll * fp.speed) % (SCREEN_WIDTH + 80);
            const px = fx < -40 ? fx + SCREEN_WIDTH + 80 : fx;
            const py = fp.y + (REDUCED_MOTION ? 0 : Math.sin(now * 0.0014 + fp.phase) * 7);
            pen.globalAlpha = 0.20;
            pen.save();
            pen.translate(px, py);
            pen.rotate(Math.PI / 4);
            pen.strokeRect(-fp.size / 2, -fp.size / 2, fp.size, fp.size);
            pen.restore();
        }
        pen.globalAlpha = 1;

        drawHills(scroll, 0.11, GROUND_Y - 82, 0.9, pal.hillFar, null);
        drawHills(scroll, 0.24, GROUND_Y - 46, 2.8, pal.hillMid, null);
        drawHills(scroll, 0.40, GROUND_Y - 18, 5.1, pal.hillNear, pal.line);
    }

    function drawGround(game, scroll, level, now) {
        const pal = BIOMES[(level - 1) % BIOMES.length];
        const grd = pen.createLinearGradient(0, GROUND_Y, 0, SCREEN_HEIGHT);
        grd.addColorStop(0, "#141A3B");
        grd.addColorStop(0.45, "#0B0F25");
        grd.addColorStop(1, BG_DARK);
        pen.fillStyle = grd;
        pen.fillRect(0, GROUND_Y, SCREEN_WIDTH, SCREEN_HEIGHT - GROUND_Y);

        // Lưới phối cảnh neon chạy mượt
        pen.save();
        pen.beginPath();
        pen.rect(0, GROUND_Y, SCREEN_WIDTH, SCREEN_HEIGHT - GROUND_Y);
        pen.clip();
        pen.strokeStyle = pal.line;
        pen.globalAlpha = 0.16;
        pen.lineWidth = 1.3;
        const spacing = 46;
        const shift = scroll % spacing;
        pen.beginPath();
        for (let x = -46; x < SCREEN_WIDTH + 92; x += spacing) {
            const topX = x - shift;
            const botX = topX - 58;
            pen.moveTo(topX, GROUND_Y);
            pen.lineTo(botX, SCREEN_HEIGHT);
        }
        pen.moveTo(0, GROUND_Y + 22); pen.lineTo(SCREEN_WIDTH, GROUND_Y + 22);
        pen.moveTo(0, GROUND_Y + 54); pen.lineTo(SCREEN_WIDTH, GROUND_Y + 54);
        pen.moveTo(0, GROUND_Y + 94); pen.lineTo(SCREEN_WIDTH, GROUND_Y + 94);
        pen.stroke();
        pen.restore();

        // Dải sáng chân trời 2 lớp (không cần shadowBlur nặng)
        const bloom = pen.createLinearGradient(0, GROUND_Y - 12, 0, GROUND_Y + 14);
        bloom.addColorStop(0, "rgba(0,0,0,0)");
        bloom.addColorStop(0.5, pal.line + "55");
        bloom.addColorStop(1, "rgba(0,0,0,0)");
        pen.fillStyle = bloom;
        pen.fillRect(0, GROUND_Y - 12, SCREEN_WIDTH, 26);

        pen.fillStyle = WHITE_SOFT;
        pen.fillRect(0, GROUND_Y - 1.5, SCREEN_WIDTH, 3);
        pen.fillStyle = pal.line;
        pen.fillRect(0, GROUND_Y + 1, SCREEN_WIDTH, 2);

        // Hố khoét mặt đất + tia năng lượng cho hố rộng (nhảy đôi)
        for (const o of game.obstacles) {
            if (o.kind !== "pit") continue;
            const rect = o.getRect();
            pen.fillStyle = BG_DARK;
            pen.fillRect(rect.x, GROUND_Y - 2, rect.width, SCREEN_HEIGHT - GROUND_Y + 4);
            if (o.needs !== null) {
                const rift = pen.createLinearGradient(rect.x, GROUND_Y, rect.x, SCREEN_HEIGHT);
                rift.addColorStop(0, ROSE + "30");
                rift.addColorStop(1, "rgba(244,63,94,0)");
                pen.fillStyle = rift;
                pen.fillRect(rect.x, GROUND_Y, rect.width, SCREEN_HEIGHT - GROUND_Y);

                pen.fillStyle = ROSE;
                pen.fillRect(rect.x, GROUND_Y, 4, SCREEN_HEIGHT - GROUND_Y);
                pen.fillRect(rect.x + rect.width - 4, GROUND_Y, 4, SCREEN_HEIGHT - GROUND_Y);

                pen.save();
                pen.setLineDash([10, 7]);
                pen.lineDashOffset = -(now * 0.04);
                pen.strokeStyle = ROSE;
                pen.lineWidth = 3;
                pen.beginPath();
                pen.moveTo(rect.x + 2, GROUND_Y + 2);
                pen.lineTo(rect.x + rect.width - 2, GROUND_Y + 2);
                pen.stroke();
                pen.restore();
            }
        }
    }

    function drawBadge(cx, cy, gesture) {
        const col = GESTURE_COLORS[gesture];
        const glow = getGlowSprite(col);
        pen.save();
        pen.globalAlpha = 0.55;
        pen.drawImage(glow, cx - 32, cy - 32, 64, 64);
        pen.globalAlpha = 1;
        pen.fillStyle = "rgba(8, 11, 24, 0.94)";
        pen.strokeStyle = col;
        pen.lineWidth = 2.5;
        pen.beginPath();
        pen.arc(cx, cy, 19, 0, Math.PI * 2);
        pen.fill();
        pen.stroke();
        drawHandIllustration(pen, POSES[gesture], cx - 14, cy - 14, 28, col, false);
        pen.restore();
    }

    function drawSpike(rect, color) {
        const midX = rect.x + rect.width / 2;
        const left = rect.x + 2;
        const right = rect.x + rect.width - 2;
        const top = rect.y + 1;
        const bottom = rect.y + rect.height;

        // Tinh thể 2 mặt sáng tối (faceted crystal)
        pen.save();
        pen.fillStyle = color;
        pen.beginPath();
        pen.moveTo(left, bottom);
        pen.lineTo(midX, top);
        pen.lineTo(midX, bottom);
        pen.closePath();
        pen.fill();

        pen.fillStyle = "rgba(11, 15, 33, 0.85)";
        pen.beginPath();
        pen.moveTo(midX, top);
        pen.lineTo(right, bottom);
        pen.lineTo(midX, bottom);
        pen.closePath();
        pen.fill();

        // Viền pha lê sáng
        pen.strokeStyle = WHITE_SOFT;
        pen.globalAlpha = 0.85;
        pen.lineWidth = 1.6;
        pen.beginPath();
        pen.moveTo(left, bottom);
        pen.lineTo(midX, top);
        pen.lineTo(right, bottom);
        pen.stroke();
        pen.restore();
    }

    function drawObstacles(game, now) {
        for (const o of game.obstacles) {
            const rect = o.getRect();
            if (o.kind === "spike") {
                drawSpike(rect, o.needs !== null ? GESTURE_COLORS[o.needs] : INDIGO);
            } else if (o.kind === "platform") {
                const col = o.needs !== null ? GESTURE_COLORS[o.needs] : INDIGO;
                pen.save();
                roundRectPath(pen, rect.x, rect.y, rect.width, rect.height, 9);
                const body = pen.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.height);
                body.addColorStop(0, "#1A2145");
                body.addColorStop(1, "#090C1C");
                pen.fillStyle = body;
                pen.fill();

                // Ánh kính phản chiếu chéo nhẹ bên trong khối
                pen.save();
                pen.clip();
                pen.fillStyle = col + "1C";
                pen.beginPath();
                pen.moveTo(rect.x, rect.y);
                pen.lineTo(rect.x + rect.width * 0.65, rect.y);
                pen.lineTo(rect.x + rect.width * 0.25, rect.y + rect.height);
                pen.lineTo(rect.x, rect.y + rect.height);
                pen.closePath();
                pen.fill();
                pen.restore();

                pen.strokeStyle = col;
                pen.lineWidth = 2.4;
                pen.stroke();

                // Thanh sáng mép trên sắc nét
                pen.fillStyle = WHITE_SOFT;
                pen.fillRect(rect.x + 6, rect.y + 1, Math.max(0, rect.width - 12), 2.5);
                pen.fillStyle = col;
                pen.fillRect(rect.x + 4, rect.y + 3, Math.max(0, rect.width - 8), 3);
                pen.restore();

                if (o.needs !== null && rect.x + rect.width > 0) {
                    const bx = Math.max(rect.x + 30, Math.min(rect.x + rect.width / 2, SCREEN_WIDTH - 30));
                    drawBadge(bx, rect.y + Math.min(rect.height / 2, 58), o.needs);
                }
            } else if (o.kind === "ceiling") {
                const col = GESTURE_COLORS[o.needs];
                const bottom = rect.y + rect.height;
                pen.save();
                const fillGrad = pen.createLinearGradient(0, 0, 0, bottom);
                fillGrad.addColorStop(0, "rgba(8, 11, 24, 0.96)");
                fillGrad.addColorStop(0.75, "rgba(15, 20, 44, 0.92)");
                fillGrad.addColorStop(1, col + "42");
                pen.fillStyle = fillGrad;
                pen.fillRect(rect.x, rect.y, rect.width, rect.height);

                // Viền năng lượng + tia plasma chạy ngang đáy thanh chắn
                pen.strokeStyle = col;
                pen.lineWidth = 2.5;
                pen.strokeRect(rect.x + 1, rect.y - 2, rect.width - 2, rect.height + 2);

                pen.fillStyle = col;
                pen.fillRect(rect.x, bottom - 5, rect.width, 5);
                pen.fillStyle = WHITE_SOFT;
                pen.fillRect(rect.x + 2, bottom - 3.5, rect.width - 4, 2);

                // Sóng năng lượng trượt nhẹ trên mép dưới
                if (!REDUCED_MOTION) {
                    const scanW = Math.min(48, rect.width * 0.4);
                    const scanX = rect.x + ((now * 0.14) % Math.max(1, rect.width - scanW));
                    pen.fillStyle = WHITE_SOFT;
                    pen.globalAlpha = 0.65;
                    pen.fillRect(scanX, bottom - 5, scanW, 5);
                    pen.globalAlpha = 1;
                }

                if (o.needs !== ACTION_DUCK) {
                    pen.fillStyle = col;
                    const toothW = 18;
                    for (let tx = rect.x; tx + toothW <= rect.x + rect.width; tx += toothW) {
                        pen.beginPath();
                        pen.moveTo(tx, bottom);
                        pen.lineTo(tx + toothW / 2, bottom + 9);
                        pen.lineTo(tx + toothW, bottom);
                        pen.closePath();
                        pen.fill();
                    }
                }
                pen.restore();

                const bx = Math.max(rect.x + 30, Math.min(rect.x + rect.width / 2, SCREEN_WIDTH - 30));
                drawBadge(bx, bottom - 30, o.needs);
            } else if (o.kind === "pit" && o.needs !== null) {
                drawBadge(rect.x + rect.width / 2, GROUND_Y - 34, o.needs);
            }
        }
    }

    function drawCoins(game, time) {
        const coinGlow = getGlowSprite(AMBER);
        for (const coin of game.coins) {
            if (coin.collected) continue;
            const x = Math.trunc(coin.x);
            const bob = REDUCED_MOTION ? 0 : Math.sin(time * 0.006 + coin.x * 0.04) * 2.5;
            const y = coin.y + bob;
            const squash = 0.58 + 0.42 * Math.abs(Math.cos(time / 230 + coin.x / 55));

            pen.save();
            pen.globalAlpha = 0.45;
            pen.drawImage(coinGlow, x - 20, y - 20, 40, 40);
            pen.globalAlpha = 1;
            pen.translate(x, y);
            pen.scale(squash, 1);
            const g = pen.createLinearGradient(0, -COIN_RADIUS, 0, COIN_RADIUS);
            g.addColorStop(0, "#FEF08A");
            g.addColorStop(0.5, AMBER);
            g.addColorStop(1, "#D97706");
            pen.fillStyle = g;
            pen.beginPath();
            pen.arc(0, 0, COIN_RADIUS, 0, Math.PI * 2);
            pen.fill();
            pen.strokeStyle = WHITE_SOFT;
            pen.lineWidth = 1.8;
            pen.beginPath();
            pen.arc(0, 0, COIN_RADIUS * 0.52, 0, Math.PI * 2);
            pen.stroke();
            pen.restore();
        }
    }

    function drawPlayer(game) {
        const p = game.player;

        // 1. Dải lụa Chromatic Ribbon Trail mượt mà dạng đa giác vuốt nhọn
        if (p.trail.length > 2 && !REDUCED_MOTION) {
            pen.save();
            const last = p.trail[p.trail.length - 1];
            const first = p.trail[0];
            const trailColor = last.duck ? CYAN : (last.dbl ? ROSE : INDIGO);
            const grad = pen.createLinearGradient(first.x, first.y, last.x, last.y);
            grad.addColorStop(0, trailColor + "00");
            grad.addColorStop(0.6, (last.duck ? CYAN : ROSE) + "48");
            grad.addColorStop(1, trailColor + "99");

            pen.beginPath();
            for (let i = 0; i < p.trail.length; i++) {
                const pt = p.trail[i];
                const halfH = (pt.duck ? 6 : 12) * (i / p.trail.length);
                if (i === 0) pen.moveTo(pt.x, pt.y - halfH);
                else pen.lineTo(pt.x, pt.y - halfH);
            }
            for (let i = p.trail.length - 1; i >= 0; i--) {
                const pt = p.trail[i];
                const halfH = (pt.duck ? 6 : 12) * (i / p.trail.length);
                pen.lineTo(pt.x, pt.y + halfH);
            }
            pen.closePath();
            pen.fillStyle = grad;
            pen.fill();
            pen.restore();
        }

        // 2. Dạng Lép xuống: ván trượt năng lượng màu xanh ngọc phát sáng
        if (p.isDucked()) {
            const flatW = PLAYER_SIZE + 12;
            const flatLeft = PLAYER_X - 6;
            const flatTop = p.getBottom() - DUCK_HEIGHT;
            const glow = getGlowSprite(CYAN);
            pen.save();
            pen.globalAlpha = 0.65;
            pen.drawImage(glow, flatLeft + flatW / 2 - 42, flatTop + DUCK_HEIGHT / 2 - 30, 84, 60);
            pen.globalAlpha = 1;
            roundRectPath(pen, flatLeft, flatTop, flatW, DUCK_HEIGHT, 8);
            const g = pen.createLinearGradient(flatLeft, flatTop, flatLeft + flatW, flatTop);
            g.addColorStop(0, "#06B6D4");
            g.addColorStop(0.5, WHITE_SOFT);
            g.addColorStop(1, "#22D3EE");
            pen.fillStyle = g;
            pen.fill();
            roundRectPath(pen, flatLeft + 6, flatTop + 4.5, flatW - 12, DUCK_HEIGHT - 9, 4);
            pen.fillStyle = SURFACE_DARK;
            pen.fill();
            pen.fillStyle = CYAN;
            pen.fillRect(flatLeft + 10, flatTop + 7.5, flatW - 20, 3);
            pen.restore();
            return;
        }

        // 3. Khối Prism Cube chính với hào quang sprite (0ms lag) + lõi tinh thể
        const rect = p.getRect();
        const cx = rect.x + PLAYER_SIZE / 2;
        const cy = rect.y + PLAYER_SIZE / 2;
        const angle = -p.angle * Math.PI / 180;
        const glowColor = p.doubleUsed ? ROSE : INDIGO;
        const sprite = getGlowSprite(glowColor);

        pen.save();
        pen.globalAlpha = 0.7;
        pen.drawImage(sprite, cx - 44, cy - 44, 88, 88);
        pen.globalAlpha = 1;

        pen.translate(cx, cy);
        pen.rotate(angle);
        pen.scale(p.squashX, p.squashY);

        const cubeGrad = pen.createLinearGradient(-PLAYER_SIZE / 2, -PLAYER_SIZE / 2, PLAYER_SIZE / 2, PLAYER_SIZE / 2);
        cubeGrad.addColorStop(0, "#818CF8");
        cubeGrad.addColorStop(0.5, "#EC4899");
        cubeGrad.addColorStop(1, "#22D3EE");
        roundRectPath(pen, -PLAYER_SIZE / 2, -PLAYER_SIZE / 2, PLAYER_SIZE, PLAYER_SIZE, 9);
        pen.fillStyle = cubeGrad;
        pen.fill();

        // Viền phản sáng trắng mảnh ở mép trên-trái
        pen.strokeStyle = "rgba(255, 255, 255, 0.55)";
        pen.lineWidth = 1.5;
        pen.stroke();

        roundRectPath(pen, -PLAYER_SIZE / 2 + 4.5, -PLAYER_SIZE / 2 + 4.5, PLAYER_SIZE - 9, PLAYER_SIZE - 9, 5.5);
        pen.fillStyle = SURFACE_DARK;
        pen.fill();

        // Lõi kim cương xoay ngược nhẹ bên trong khối
        pen.rotate(-angle * 0.5 + Math.PI / 4);
        roundRectPath(pen, -6, -6, 12, 12, 2.5);
        pen.fillStyle = p.doubleUsed ? ROSE : WHITE_SOFT;
        pen.fill();
        pen.restore();

        // 4. Vòng shockwave kép khi Nhảy đôi
        if (p.doubleFlash > 0) {
            const prog = 1 - p.doubleFlash / 16;
            pen.save();
            pen.strokeStyle = ROSE;
            pen.lineWidth = 4 * (1 - prog);
            pen.globalAlpha = 1 - prog;
            pen.beginPath();
            pen.arc(cx, cy, PLAYER_SIZE / 2 + prog * 48, 0, Math.PI * 2);
            pen.stroke();

            pen.strokeStyle = WHITE_SOFT;
            pen.lineWidth = 2 * (1 - prog);
            pen.beginPath();
            pen.arc(cx, cy, PLAYER_SIZE / 2 + prog * 30, 0, Math.PI * 2);
            pen.stroke();
            pen.restore();
        }
    }

    function drawWarning(gesture, time) {
        const bob = REDUCED_MOTION ? 0 : Math.sin(time / 110) * 4;
        const col = GESTURE_COLORS[gesture];
        const right = SCREEN_WIDTH - 16;
        const top = 20 + bob;
        pen.font = "800 21px " + DISPLAY_FONT;
        const width = Math.max(166, 72 + pen.measureText(WARNING_TEXTS[gesture]).width);
        const height = 52;
        const left = right - width;

        pen.save();
        roundRectPath(pen, left, top, width, height, 16);
        pen.fillStyle = "rgba(8, 11, 24, 0.92)";
        pen.fill();
        pen.strokeStyle = col;
        pen.lineWidth = 2.4;
        pen.stroke();

        pen.fillStyle = col;
        pen.beginPath();
        pen.arc(left + 28, top + height / 2, 18, 0, Math.PI * 2);
        pen.fill();
        drawHandIllustration(pen, POSES[gesture], left + 13, top + height / 2 - 15, 30, BG_DARK, false);

        pen.fillStyle = WHITE_SOFT;
        pen.textBaseline = "middle";
        pen.textAlign = "left";
        pen.fillText(WARNING_TEXTS[gesture], left + 54, top + height / 2 + 1);
        pen.restore();
    }

    function drawLevelStamp(level, age) {
        const life = 1650;
        if (age > life) return;
        const alpha = age > life - 420 ? (life - age) / 420 : 1;
        const scale = (age < 200 && !REDUCED_MOTION) ? 1.45 - (age / 200) * 0.45 : 1;
        const pal = BIOMES[(level - 1) % BIOMES.length];

        pen.save();
        pen.globalAlpha = alpha;
        pen.translate(SCREEN_WIDTH / 2, 112);
        pen.scale(scale, scale);
        pen.font = "900 40px " + DISPLAY_FONT;
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        const text = "CẤP " + level + " · " + pal.name.toUpperCase();
        const w = pen.measureText(text).width + 52;

        roundRectPath(pen, -w / 2, -31, w, 62, 20);
        const grad = pen.createLinearGradient(-w / 2, 0, w / 2, 0);
        grad.addColorStop(0, pal.sunA);
        grad.addColorStop(1, pal.sunB);
        pen.fillStyle = grad;
        pen.fill();
        pen.strokeStyle = "rgba(255,255,255,0.45)";
        pen.lineWidth = 1.5;
        pen.stroke();
        pen.fillStyle = BG_DARK;
        pen.fillText(text, 0, 2);
        pen.restore();
    }

    // ---------- Hạt, mảnh tinh thể vỡ & gợn sóng tiếp đất ----------
    let particles = [];
    let ripples = [];
    let floatingTexts = [];
    let shakeAmount = 0;

    function addParticles(count, x, y, colors, spread, upward, size, shard) {
        const n = REDUCED_MOTION ? Math.ceil(count / 3) : count;
        for (let i = 0; i < n; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (0.35 + Math.random() * 0.65) * spread;
            particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - upward,
                size: size * (0.6 + Math.random() * 0.8),
                color: randomChoice(colors),
                life: 1,
                kind: shard ? "shard" : (Math.random() < 0.5 ? "diamond" : "dot"),
                spin: (Math.random() - 0.5) * 10
            });
        }
    }

    function handleGameEvents(game, now) {
        const p = game.player;
        const feetX = PLAYER_X + PLAYER_SIZE / 2;
        const feetY = p.getBottom();
        for (const ev of game.events) {
            if (ev.type === "jump") {
                addParticles(9, feetX, feetY, [AMBER, WHITE_SOFT, INDIGO], 3.0, 0.9, 4.5, false);
                sound.play("jump");
            } else if (ev.type === "double") {
                addParticles(18, feetX, feetY - PLAYER_SIZE / 2, [ROSE, WHITE_SOFT, VIOLET], 4.6, 0.4, 5.2, true);
                sound.play("double");
            } else if (ev.type === "land") {
                addParticles(8, feetX, feetY, [INDIGO, CYAN, WHITE_SOFT], 2.8, 1.2, 3.6, false);
                ripples.push({ x: feetX, y: ev.y || GROUND_Y, r: 6, life: 1, color: CYAN });
            } else if (ev.type === "duck") {
                addParticles(8, feetX, feetY, [CYAN, WHITE_SOFT], 2.8, 0.5, 4, false);
                sound.play("duck");
            } else if (ev.type === "coin") {
                addParticles(11, ev.x, ev.y, [AMBER, "#FEF08A", WHITE_SOFT], 3.4, 0.7, 4.2, false);
                floatingTexts.push({ x: ev.x, y: ev.y - 14, text: "+" + COIN_POINTS, life: 1 });
                sound.play("coin");
            } else if (ev.type === "crash") {
                addParticles(42, feetX, feetY - PLAYER_SIZE / 2, [INDIGO, ROSE, AMBER, CYAN, WHITE_SOFT], 8.2, 3.4, 8, true);
                if (!REDUCED_MOTION) shakeAmount = 13;
                sound.play("crash");
            } else if (ev.type === "level") {
                levelStampTime = now;
                levelStampValue = ev.level;
                addParticles(24, SCREEN_WIDTH / 2, 112, [AMBER, ROSE, CYAN, INDIGO, WHITE_SOFT], 6.4, 1.6, 5.5, true);
                sound.play("level");
            }
        }
        game.events = [];
    }

    function updateParticles(steps, speed) {
        particles = particles.filter(function (pt) {
            for (let i = 0; i < steps; i++) {
                pt.x += pt.vx - speed * 0.28;
                pt.y += pt.vy;
                pt.vy += 0.24;
                pt.life -= 0.025;
            }
            return pt.life > 0;
        });
        ripples = ripples.filter(function (rp) {
            for (let i = 0; i < steps; i++) {
                rp.x -= speed * 0.7;
                rp.r += 2.6;
                rp.life -= 0.06;
            }
            return rp.life > 0;
        });
        floatingTexts = floatingTexts.filter(function (item) {
            for (let i = 0; i < steps; i++) {
                item.y -= 0.9;
                item.life -= 0.03;
            }
            return item.life > 0;
        });
    }

    function drawParticles() {
        for (const rp of ripples) {
            pen.save();
            pen.globalAlpha = Math.max(rp.life, 0) * 0.75;
            pen.strokeStyle = rp.color;
            pen.lineWidth = 2.2;
            pen.beginPath();
            pen.ellipse(rp.x, rp.y, rp.r, rp.r * 0.22, 0, 0, Math.PI * 2);
            pen.stroke();
            pen.restore();
        }
        for (const pt of particles) {
            pen.save();
            pen.globalAlpha = Math.max(pt.life, 0);
            pen.fillStyle = pt.color;
            if (pt.kind === "shard") {
                pen.translate(pt.x, pt.y);
                pen.rotate(pt.spin * (1 - pt.life));
                pen.beginPath();
                pen.moveTo(0, -pt.size * 0.7);
                pen.lineTo(pt.size * 0.6, pt.size * 0.5);
                pen.lineTo(-pt.size * 0.5, pt.size * 0.4);
                pen.closePath();
                pen.fill();
            } else if (pt.kind === "diamond") {
                pen.translate(pt.x, pt.y);
                pen.rotate(Math.PI / 4 + pt.spin * (1 - pt.life));
                pen.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
            } else {
                pen.beginPath();
                pen.arc(pt.x, pt.y, pt.size / 2, 0, Math.PI * 2);
                pen.fill();
            }
            pen.restore();
        }
        for (const item of floatingTexts) {
            pen.save();
            pen.globalAlpha = Math.max(item.life, 0);
            pen.fillStyle = "#FEF08A";
            pen.font = "900 19px " + DISPLAY_FONT;
            pen.textAlign = "center";
            pen.fillText(item.text, item.x, item.y);
            pen.restore();
        }
    }

    let levelStampTime = -100000;
    let levelStampValue = 1;

    function renderGame(game, now) {
        if (gameCanvas.width === 0) resizeGameCanvas();
        let sx = 0, sy = 0;
        if (shakeAmount > 0.3) {
            sx = (Math.random() - 0.5) * shakeAmount;
            sy = (Math.random() - 0.5) * shakeAmount;
            shakeAmount *= 0.88;
        }
        pen.setTransform(renderScale, 0, 0, renderScale, sx * renderScale, sy * renderScale);
        const scroll = game.distance;
        const level = game.getLevel();
        drawBackground(scroll, level, now);
        drawGround(game, scroll, level, now);
        drawCoins(game, now);
        drawObstacles(game, now);
        if (!game.gameOver) drawPlayer(game);
        drawParticles();

        const warning = game.getWarning();
        if (warning !== null && !game.gameOver) drawWarning(warning, now);
        drawLevelStamp(levelStampValue, now - levelStampTime);
    }

    // =================================================================
    //  9. HERO HOLOGRAPHIC HAND VISUALIZER (TƯƠNG TÁC KHI HOVER THẺ)
    // =================================================================
    const heroCanvas = document.getElementById("hero-canvas");
    const heroPen = heroCanvas.getContext("2d");
    const heroCard = document.getElementById("hero-card");
    const heroPill = document.getElementById("hero-pill");
    const heroAction = document.getElementById("hero-action");
    const gestureListItems = document.querySelectorAll("#gesture-list li");
    const HERO_HOLD_MS = 1550;
    const HERO_MOVE_MS = 420;
    const HERO_ACTIONS = ["chạy bình thường", "nhảy đơn", "nhảy đôi", "lép xuống", "tạm dừng", "chơi tiếp"];
    const HERO_NAMES = ["Nắm tay", "1 ngón", "2 ngón", "Xòe tay", "Cái xuống", "Cái lên"];
    const HERO_CYCLE_COUNT = 4;
    let heroCurrent = -1;
    let heroPinnedGesture = null;

    function setHeroUi(index) {
        if (index === heroCurrent) return;
        heroCurrent = index;
        const accent = GESTURE_COLORS[index];
        heroPill.textContent = HERO_NAMES[index];
        heroPill.style.background = accent;
        heroAction.textContent = HERO_ACTIONS[index];
        if (heroCard) heroCard.style.setProperty("--hero-accent", accent);
        for (const item of gestureListItems) {
            item.classList.toggle("is-current", Number(item.dataset.gesture) === index);
        }
    }

    function drawHero(now) {
        let index;
        let points;
        if (heroPinnedGesture !== null) {
            index = heroPinnedGesture;
            points = POSES[index];
        } else {
            const cycle = HERO_HOLD_MS + HERO_MOVE_MS;
            const t = now % (cycle * HERO_CYCLE_COUNT);
            index = Math.floor(t / cycle);
            const inCycle = t - index * cycle;
            const next = (index + 1) % HERO_CYCLE_COUNT;
            points = POSES[index];
            if (inCycle > HERO_HOLD_MS) {
                const amount = REDUCED_MOTION ? 1 : (inCycle - HERO_HOLD_MS) / HERO_MOVE_MS;
                points = blendPoses(POSES[index], POSES[next], easeInOut(amount));
            }
        }

        setHeroUi(index);
        const accent = GESTURE_COLORS[index];
        const size = heroCanvas.width;
        const center = size / 2;
        heroPen.clearRect(0, 0, size, size);

        // Hào quang trung tâm
        const glow = getGlowSprite(accent);
        heroPen.save();
        heroPen.globalAlpha = 0.65;
        heroPen.drawImage(glow, center - size * 0.44, center - size * 0.44, size * 0.88, size * 0.88);
        heroPen.restore();

        // 2 vòng holographic đồng tâm xoay ngược chiều siêu thanh mảnh
        heroPen.save();
        heroPen.translate(center, center);
        heroPen.rotate(REDUCED_MOTION ? 0 : now * 0.00025);
        heroPen.strokeStyle = accent + "44";
        heroPen.lineWidth = 1.6;
        heroPen.setLineDash([8, 10]);
        heroPen.beginPath();
        heroPen.arc(0, 0, size * 0.42, 0, Math.PI * 2);
        heroPen.stroke();

        heroPen.rotate(REDUCED_MOTION ? 0 : -now * 0.0006);
        heroPen.strokeStyle = "rgba(255,255,255,0.14)";
        heroPen.setLineDash([24, 18]);
        heroPen.beginPath();
        heroPen.arc(0, 0, size * 0.35, 0, Math.PI * 2);
        heroPen.stroke();
        heroPen.restore();

        // Đường quét scan mảnh chạy lên xuống
        if (!REDUCED_MOTION) {
            const scanY = size * (0.14 + 0.72 * (0.5 + 0.5 * Math.sin(now * 0.002)));
            const scanGrad = heroPen.createLinearGradient(size * 0.16, scanY, size * 0.84, scanY);
            scanGrad.addColorStop(0, "rgba(0,0,0,0)");
            scanGrad.addColorStop(0.5, accent + "66");
            scanGrad.addColorStop(1, "rgba(0,0,0,0)");
            heroPen.fillStyle = scanGrad;
            heroPen.fillRect(size * 0.16, scanY, size * 0.68, 2);
        }

        drawHandIllustration(heroPen, points, size * 0.14, size * 0.03, size * 0.72, accent, true, now);

        // Dải mô phỏng khối Prism Cube chạy/nhảy/lép trực quan theo đúng cử chỉ tay phía trên
        const trackY = size * 0.89;
        const trackL = size * 0.12;
        const trackR = size * 0.88;
        heroPen.save();
        const lineGrad = heroPen.createLinearGradient(trackL, trackY, trackR, trackY);
        lineGrad.addColorStop(0, "rgba(0,0,0,0)");
        lineGrad.addColorStop(0.25, accent + "AA");
        lineGrad.addColorStop(0.75, accent + "AA");
        lineGrad.addColorStop(1, "rgba(0,0,0,0)");
        heroPen.fillStyle = lineGrad;
        heroPen.fillRect(trackL, trackY, trackR - trackL, 2.5);

        // Vạch trượt tốc độ dưới đường chạy
        if (!REDUCED_MOTION) {
            const shift = (now * 0.14) % 28;
            heroPen.fillStyle = accent + "44";
            for (let tx = trackL + 16; tx < trackR - 16; tx += 28) {
                heroPen.fillRect(tx - shift * 0.5, trackY + 7, 10, 2);
            }
        }

        // Khối Prism Cube mini phản ứng theo cử chỉ hiện tại (0 chạy, 1 nhảy, 2 nhảy đôi, 3 lép)
        const cubeX = center;
        const cyclePhase = ((now % 900) / 900);
        let jumpOffset = 0;
        let spin = 0;
        let shockR = 0;
        if (index === ACTION_SINGLE && !REDUCED_MOTION) {
            jumpOffset = Math.sin(cyclePhase * Math.PI) * 34;
            spin = cyclePhase * Math.PI * 0.5;
        } else if (index === ACTION_DOUBLE && !REDUCED_MOTION) {
            if (cyclePhase < 0.45) {
                const p = cyclePhase / 0.45;
                jumpOffset = Math.sin(p * Math.PI * 0.5) * 28;
            } else {
                const p = (cyclePhase - 0.45) / 0.55;
                jumpOffset = 28 + Math.sin(p * Math.PI) * 28 - p * 28;
                shockR = p * 30;
            }
            spin = cyclePhase * Math.PI;
        }

        if (index === ACTION_DUCK) {
            // Dạng ván trượt năng lượng xanh ngọc
            const fw = 36, fh = 12;
            heroPen.drawImage(getGlowSprite(CYAN), cubeX - 28, trackY - fh - 16, 56, 36);
            roundRectPath(heroPen, cubeX - fw / 2, trackY - fh, fw, fh, 5);
            heroPen.fillStyle = CYAN;
            heroPen.fill();
            roundRectPath(heroPen, cubeX - fw / 2 + 4, trackY - fh + 3, fw - 8, fh - 6, 3);
            heroPen.fillStyle = SURFACE_DARK;
            heroPen.fill();
        } else {
            const cs = 22;
            const cy = trackY - cs / 2 - jumpOffset;
            heroPen.drawImage(glow, cubeX - 28, cy - 28, 56, 56);
            if (shockR > 2 && shockR < 26) {
                heroPen.strokeStyle = ROSE;
                heroPen.globalAlpha = 1 - shockR / 26;
                heroPen.lineWidth = 2.2;
                heroPen.beginPath();
                heroPen.arc(cubeX, trackY - 28, shockR, 0, Math.PI * 2);
                heroPen.stroke();
                heroPen.globalAlpha = 1;
            }
            heroPen.translate(cubeX, cy);
            heroPen.rotate(spin);
            const cg = heroPen.createLinearGradient(-cs / 2, -cs / 2, cs / 2, cs / 2);
            cg.addColorStop(0, INDIGO);
            cg.addColorStop(0.55, ROSE);
            cg.addColorStop(1, CYAN);
            roundRectPath(heroPen, -cs / 2, -cs / 2, cs, cs, 5);
            heroPen.fillStyle = cg;
            heroPen.fill();
            roundRectPath(heroPen, -cs / 2 + 3.5, -cs / 2 + 3.5, cs - 7, cs - 7, 3);
            heroPen.fillStyle = SURFACE_DARK;
            heroPen.fill();
            heroPen.fillStyle = WHITE_SOFT;
            heroPen.fillRect(-2.5, -2.5, 5, 5);
        }
        heroPen.restore();
    }

    // =================================================================
    //  10. ĐIỀU KHIỂN: YOLO HAND AI + BÀN PHÍM + CẢM ỨNG
    // =================================================================
    let controlMode = "keyboard";
    let brainReady = false;
    let calibrated = false;
    const keysDown = {};
    let touchJump = false, touchDouble = false, touchDuck = false;

    function brainState() { return brainReady ? window.GestureBrain.getState() : null; }

    function readAction() {
        let action = ACTION_RUN;
        const st = brainState();
        if (controlMode === "camera" && st !== null) action = st.action;
        if (keysDown["ArrowDown"] || keysDown["KeyS"] || touchDuck) action = ACTION_DUCK;
        else if (keysDown["ArrowUp"] || touchDouble) action = ACTION_DOUBLE;
        else if ((keysDown["Space"] || touchJump) && action === ACTION_RUN) action = ACTION_SINGLE;
        return action;
    }

    function updateFingerDots(containerId, fingerStates) {
        const container = document.getElementById(containerId);
        if (!container) return;
        const dots = container.querySelectorAll(".finger-dot");
        for (let i = 0; i < dots.length; i++) {
            const st = fingerStates && i < fingerStates.length ? fingerStates[i] : 0;
            dots[i].classList.toggle("is-up", st === 1);
            dots[i].classList.toggle("is-mid", st === -1);
        }
    }

    function drawCameraView(canvas, context, fingerDotsId, fpsId, frameBoxId) {
        const width = canvas.width;
        const height = canvas.height;
        const source = window.GestureBrain.getCameraCanvas();
        context.drawImage(source, 0, 0, width, height);

        const st = window.GestureBrain.getState();
        updateFingerDots(fingerDotsId, st.handFound ? st.fingerStates : []);
        const fpsEl = document.getElementById(fpsId);
        if (fpsEl) {
            fpsEl.textContent = st.fps ? (Math.round(st.fps) + " FPS") : "";
            fpsEl.hidden = !st.fps;
        }

        const frameBox = frameBoxId ? document.getElementById(frameBoxId) : null;
        if (frameBox) {
            const activeCol = (st.handFound && st.action > 0) ? GESTURE_COLORS[st.action] : "";
            frameBox.style.borderColor = activeCol || "";
            frameBox.style.boxShadow = activeCol ? ("0 0 28px -8px " + activeCol) : "";
        }

        if (st.landmarks !== null) {
            const pts = st.landmarks.map(function (lm) { return [lm.x * width, lm.y * height]; });
            const color = st.classIndex >= 0 ? GESTURE_COLORS[st.classIndex] : INDIGO;
            drawLiveSkeleton(context, pts, st.bbox, st.handConfidence, color, st.fingerStates, Math.max(2.6, width / 110));
        }
    }

    const classRows = document.getElementById("class-rows");
    const classRowEls = [];
    const classBarFills = [];
    const classPercents = [];
    const commandBox = document.getElementById("command");
    const commandValue = document.getElementById("command-value");
    const rejectBanner = document.getElementById("reject-banner");
    const panelEngineTag = document.getElementById("panel-engine-tag");
    const CLASS_LABELS = ["Chạy", "1 ngón", "2 ngón", "Xòe tay", "Cái xuống", "Cái lên"];

    function buildClassRows() {
        for (let i = 0; i < CLASS_LABELS.length; i++) {
            const row = document.createElement("li");
            row.className = "class-row";
            const glyph = document.createElement("span");
            glyph.className = "glyph";
            glyph.innerHTML = handGlyphSvg(POSES[i], GESTURE_COLORS[i], "#080B1A");
            const name = document.createElement("span");
            name.className = "class-row-name";
            name.textContent = CLASS_LABELS[i];
            const bar = document.createElement("div");
            bar.className = "class-bar";
            const fill = document.createElement("div");
            fill.style.background = GESTURE_COLORS[i];
            bar.appendChild(fill);
            const percent = document.createElement("span");
            percent.className = "class-percent";
            percent.textContent = "0%";
            row.appendChild(glyph);
            row.appendChild(name);
            row.appendChild(bar);
            row.appendChild(percent);
            classRows.appendChild(row);
            classRowEls.push(row);
            classBarFills.push(fill);
            classPercents.push(percent);
        }
    }

    let shownCommand = -1;
    function showCommand(action) {
        if (action === shownCommand) return;
        shownCommand = action;
        const col = GESTURE_COLORS[action];
        commandValue.textContent = ACTION_NAMES[action];
        commandValue.style.color = col;
        commandBox.style.background = col + "22";
        commandBox.style.borderColor = col + "77";
        commandBox.style.boxShadow = action > 0 ? ("0 8px 24px -10px " + col) : "none";
    }

    function onBrainUpdate(st) {
        if (panelEngineTag && st.engine) {
            panelEngineTag.textContent = st.engine.indexOf("Local") !== -1 ? "YOLO Local" : "YOLO ONNX";
        }
        for (let i = 0; i < classBarFills.length; i++) {
            const p = (st.handFound && i < st.probabilities.length) ? st.probabilities[i] : 0;
            classBarFills[i].style.width = (p * 100) + "%";
            classPercents[i].textContent = Math.round(p * 100) + "%";
            classRowEls[i].classList.toggle("is-top", st.handFound && st.classIndex === i);
        }
        if (rejectBanner) {
            if (st.handFound && st.rejectReason) {
                rejectBanner.textContent = st.rejectReason;
                rejectBanner.classList.add("is-visible");
            } else {
                rejectBanner.classList.remove("is-visible");
            }
        }
    }

    document.addEventListener("keydown", function (event) {
        keysDown[event.code] = true;
        if ((event.code === "Space" || event.code === "ArrowUp" || event.code === "ArrowDown") && currentScreen === "game") {
            event.preventDefault();
        }
        if (currentScreen !== "game") return;
        if (event.code === "KeyP" || event.code === "Escape") {
            if (phase === "playing") pauseGame();
            else if (phase === "paused") resumeGame();
        }
        if (event.code === "KeyM") toggleSound();
        if (phase === "over" && (event.code === "Space" || event.code === "Enter") && performance.now() - overTime > 600) {
            event.preventDefault();
            startRound();
        }
        if (phase === "paused" && event.code === "Enter") {
            event.preventDefault();
            resumeGame();
        }
    });
    document.addEventListener("keyup", function (event) { keysDown[event.code] = false; });

    function bindHoldButton(btn, onChange) {
        btn.addEventListener("pointerdown", function (e) { e.preventDefault(); onChange(true); });
        btn.addEventListener("pointerup", function () { onChange(false); });
        btn.addEventListener("pointerleave", function () { onChange(false); });
        btn.addEventListener("pointercancel", function () { onChange(false); });
    }
    bindHoldButton(document.getElementById("touch-jump"), function (v) { touchJump = v; });
    bindHoldButton(document.getElementById("touch-double"), function (v) { touchDouble = v; });
    bindHoldButton(document.getElementById("touch-duck"), function (v) { touchDuck = v; });

    // =================================================================
    //  11. MÀN HÌNH, GSAP TRANSITIONS & LUỒNG CHƠI
    // =================================================================
    let currentScreen = "title";
    let phase = "idle";
    let game = new Game();
    let bestScore = Number(readStorage("prismDashBest", "0")) || 0;
    let countdownStart = 0;
    let overTime = 0;
    let restartHoldMs = 0;
    let handMissingMs = 0;
    let lastTime = null;
    let leftoverMs = 0;

    const screens = {
        title: document.getElementById("screen-title"),
        loading: document.getElementById("screen-loading"),
        error: document.getElementById("screen-error"),
        calibrate: document.getElementById("screen-calibrate"),
        game: document.getElementById("screen-game")
    };

    function animateScreenEntrance(screenEl) {
        if (REDUCED_MOTION || !window.gsap) return;
        window.gsap.fromTo(screenEl, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.36, ease: "expo.out", clearProps: "transform" });
    }

    function showScreen(name) {
        for (const key in screens) screens[key].classList.toggle("is-active", key === name);
        currentScreen = name;
        document.body.classList.toggle("is-playing-screen", name === "game");
        window.scrollTo(0, 0);
        animateScreenEntrance(screens[name]);
        if (name === "game") resizeGameCanvas();
        if (name === "title") updateTitleBest();
    }

    function updateTitleBest() {
        const chip = document.getElementById("title-best");
        const val = document.getElementById("title-best-value");
        if (bestScore > 0) {
            chip.hidden = false;
            val.textContent = "Kỷ lục: " + bestScore;
        } else {
            chip.hidden = true;
        }
        const startLabel = document.getElementById("start-camera-label");
        if (startLabel) {
            startLabel.textContent = brainReady ? "Chơi tiếp" : "Chơi ngay";
        }
    }

    function showError(title, message) {
        document.getElementById("error-title").textContent = title;
        document.getElementById("error-message").textContent = message;
        showScreen("error");
    }

    async function startCameraMode() {
        sound.prepare();
        controlMode = "camera";
        if (brainReady) {
            if (calibrated) enterGame();
            else startCalibration();
            return;
        }
        if (window.GestureBrain === undefined) {
            showError("Thiếu bộ não AI", "Không tìm thấy gesture_brain.js.");
            return;
        }
        showScreen("loading");
        try {
            await window.GestureBrain.start({ onUpdate: onBrainUpdate, mode: "auto" });
            brainReady = true;
            if (currentScreen === "loading") startCalibration();
        } catch (error) {
            console.error("Không mở được webcam:", error);
            const errName = error && error.name ? error.name : "";
            const errDetail = error && error.message ? error.message : String(error || "");
            let message = "Không thể kết nối webcam hoặc tải model YOLO. Hãy chạy `python yolo_server.py` để dùng trực tiếp webcam qua DirectShow, hoặc cấp quyền camera trên trình duyệt.";
            if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
                message = "Bạn đã chặn quyền camera trên trình duyệt. Hãy bật lại quyền camera ở thanh địa chỉ rồi bấm Thử lại.";
            } else if (errName === "NotReadableError" || errName === "TrackStartError" || errName === "AbortError") {
                message = "Webcam đang bị ứng dụng khác chiếm hoặc trình duyệt lỗi Media Foundation. Hãy chạy `python yolo_server.py` rồi mở lại http://localhost:8000/.";
            }
            if (errName || errDetail) message += " (" + [errName, errDetail].filter(Boolean).join(": ") + ")";
            showError("Chưa mở được webcam", message);
        }
    }

    function startKeyboardMode() {
        sound.prepare();
        controlMode = "keyboard";
        enterGame();
    }

    // ---------- Khởi động tay ----------
    const CALIBRATION_HOLD_MS = 450;
    const steps = document.querySelectorAll("#steps .step");
    const calibrateCanvas = document.getElementById("calibrate-canvas");
    const calibratePen = calibrateCanvas.getContext("2d");
    let calibrationStep = 0;
    let calibrationHoldMs = 0;
    let calibrationDoneTime = 0;

    function startCalibration() {
        calibrationStep = 0;
        calibrationHoldMs = 0;
        calibrationDoneTime = 0;
        document.getElementById("ready-stamp").hidden = true;
        for (let i = 0; i < steps.length; i++) {
            steps[i].classList.remove("is-done");
            steps[i].classList.toggle("is-current", i === 0);
            steps[i].querySelector(".ring-progress").style.strokeDashoffset = "201";
            steps[i].querySelector(".step-status").textContent = "Chờ cử chỉ";
        }
        steps[0].querySelector(".step-status").textContent = "Làm ngay bây giờ";
        showScreen("calibrate");
    }

    function updateCalibration(deltaMs, now) {
        if (calibrationStep >= steps.length) {
            if (now - calibrationDoneTime > 800) {
                calibrated = true;
                enterGame();
            }
            return;
        }
        const st = brainState();
        const step = steps[calibrationStep];
        const target = Number(step.dataset.target);
        const matching = st !== null && st.handFound && st.action === target && st.confidence >= 0.72;

        if (matching) {
            calibrationHoldMs += deltaMs;
            step.querySelector(".step-status").textContent = "Giữ nguyên...";
        } else {
            calibrationHoldMs = Math.max(0, calibrationHoldMs - deltaMs * 2);
            if (st !== null && !st.handFound) step.querySelector(".step-status").textContent = "Chưa thấy bàn tay";
            else if (st !== null && st.rejectReason) step.querySelector(".step-status").textContent = st.rejectReason;
            else step.querySelector(".step-status").textContent = "Làm ngay bây giờ";
        }
        const progress = Math.min(1, calibrationHoldMs / CALIBRATION_HOLD_MS);
        step.querySelector(".ring-progress").style.strokeDashoffset = String(201 * (1 - progress));

        if (progress >= 1) {
            step.classList.remove("is-current");
            step.classList.add("is-done");
            step.querySelector(".step-status").textContent = "Đạt";
            sound.play("step");
            calibrationStep += 1;
            calibrationHoldMs = 0;
            if (calibrationStep < steps.length) {
                steps[calibrationStep].classList.add("is-current");
                steps[calibrationStep].querySelector(".step-status").textContent = "Làm ngay bây giờ";
            } else {
                calibrationDoneTime = now;
                document.getElementById("ready-stamp").hidden = false;
            }
        }
    }

    // ---------- Vào game ----------
    function enterGame() {
        document.getElementById("panel-camera").hidden = controlMode !== "camera";
        document.getElementById("panel-keyboard").hidden = controlMode === "camera";
        const isTouch = window.matchMedia("(pointer: coarse)").matches;
        document.getElementById("touch-controls").classList.toggle("is-active", controlMode === "keyboard" && isTouch);
        document.getElementById("over-hint").hidden = controlMode !== "camera";
        showScreen("game");
        startRound();
    }

    function setOverlay(name) {
        document.getElementById("overlay-countdown").classList.toggle("is-active", name === "countdown");
        document.getElementById("overlay-pause").classList.toggle("is-active", name === "pause");
        document.getElementById("overlay-over").classList.toggle("is-active", name === "over");
    }

    function startRound() {
        game = new Game();
        particles = [];
        ripples = [];
        floatingTexts = [];
        levelStampTime = -100000;
        restartHoldMs = 0;
        handMissingMs = 0;
        phase = "countdown";
        countdownStart = performance.now();
        lastCountdownNumber = -1;
        setOverlay("countdown");
        updateHud(true);
    }

    const COUNTDOWN_STEP_MS = 560;
    let lastCountdownNumber = -1;

    function updateCountdown(now) {
        const elapsed = now - countdownStart;
        const index = Math.floor(elapsed / COUNTDOWN_STEP_MS);
        const text = document.getElementById("countdown-text");
        if (index !== lastCountdownNumber) {
            lastCountdownNumber = index;
            if (index < 3) { text.textContent = String(3 - index); sound.play("tick"); }
            else if (index === 3) { text.textContent = "CHẠY!"; sound.play("go"); }
            if (!REDUCED_MOTION && window.gsap) {
                window.gsap.fromTo(text, { scale: 1.48, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.28, ease: "expo.out" });
            }
        }
        if (elapsed > COUNTDOWN_STEP_MS * 3 + 320) {
            phase = "playing";
            setOverlay("none");
            leftoverMs = 0;
        }
    }

    function pauseGame() {
        if (phase !== "playing") return;
        phase = "paused";
        setOverlay("pause");
        document.getElementById("resume-button").focus();
    }

    function resumeGame() {
        if (phase !== "paused") return;
        phase = "countdown";
        countdownStart = performance.now() - COUNTDOWN_STEP_MS;
        lastCountdownNumber = -1;
        setOverlay("countdown");
    }

    function finishRound(now) {
        phase = "over";
        overTime = now;
        restartHoldMs = 0;
        const score = game.getScore();
        let isNewBest = false;
        if (score > bestScore) {
            bestScore = score;
            isNewBest = true;
            writeStorage("prismDashBest", String(bestScore));
        }
        const info = describeCrash(game.crashCause);
        document.getElementById("over-title").textContent = info.title;
        document.getElementById("over-best-cell").classList.toggle("is-new", isNewBest);
        document.getElementById("over-best-label").textContent = isNewBest ? "Kỷ lục mới" : "Kỷ lục";
        document.getElementById("over-tip").textContent = info.tip;
        document.getElementById("over-mark").style.background = info.ink;
        document.getElementById("over-score").textContent = String(score);
        document.getElementById("over-coins").textContent = String(game.coinCount);
        document.getElementById("over-level").textContent = String(game.getLevel());
        document.getElementById("over-best").textContent = String(bestScore);
        document.getElementById("restart-button").style.setProperty("--hold", "0");
        window.setTimeout(function () {
            if (phase === "over") {
                setOverlay("over");
                document.getElementById("restart-button").focus();
            }
        }, 420);
        updateHud(true);
    }

    function updateHold(holdMs, deltaMs, active) {
        return active ? holdMs + deltaMs : Math.max(0, holdMs - deltaMs * 2);
    }

    function updateRestartByGesture(deltaMs, now) {
        if (controlMode !== "camera" || now - overTime < 900) return;
        restartHoldMs = updateHold(restartHoldMs, deltaMs, readAction() === ACTION_RESUME);
        const progress = Math.min(1, restartHoldMs / RESUME_HOLD_MS);
        document.getElementById("restart-button").style.setProperty("--hold", String(progress));
        if (progress >= 1) startRound();
    }

    let pauseHoldMs = 0, resumeHoldMs = 0;
    function updatePauseByGesture(deltaMs, action) {
        pauseHoldMs = updateHold(pauseHoldMs, deltaMs, action === ACTION_PAUSE);
        const progress = Math.min(1, pauseHoldMs / PAUSE_HOLD_MS);
        document.getElementById("pause-button").style.setProperty("--hold", String(progress));
        if (progress >= 1) {
            pauseHoldMs = 0;
            document.getElementById("pause-button").style.setProperty("--hold", "0");
            pauseGame();
        }
    }

    function updateResumeByGesture(deltaMs, action) {
        resumeHoldMs = updateHold(resumeHoldMs, deltaMs, action === ACTION_RESUME);
        const progress = Math.min(1, resumeHoldMs / RESUME_HOLD_MS);
        document.getElementById("resume-button").style.setProperty("--hold", String(progress));
        if (progress >= 1) {
            resumeHoldMs = 0;
            document.getElementById("resume-button").style.setProperty("--hold", "0");
            resumeGame();
        }
    }

    // ---------- HUD ----------
    const hudScore = document.getElementById("hud-score");
    const hudCoins = document.getElementById("hud-coins");
    const hudLevel = document.getElementById("hud-level");
    const hudLevelBar = document.getElementById("hud-level-bar");
    const hudBest = document.getElementById("hud-best");
    const hudBiomeDot = document.getElementById("hud-biome-dot");
    const hudBiomeName = document.getElementById("hud-biome-name");
    let hudCache = "";
    let lastCoinsShown = 0;

    function updateHud(force) {
        const score = game.getScore();
        const level = game.getLevel();
        const key = score + "|" + game.coinCount + "|" + bestScore + "|" + level;
        if (!force && key === hudCache) return;
        hudCache = key;
        hudScore.textContent = String(score);
        hudCoins.textContent = String(game.coinCount);
        hudLevel.textContent = String(level);
        hudLevelBar.style.width = ((score % POINTS_PER_LEVEL) / POINTS_PER_LEVEL * 100) + "%";
        hudBest.textContent = String(Math.max(bestScore, score));

        if (game.coinCount > lastCoinsShown && !REDUCED_MOTION && window.gsap) {
            window.gsap.fromTo(hudCoins, { scale: 1.32 }, { scale: 1, duration: 0.25, ease: "back.out(2)" });
        }
        lastCoinsShown = game.coinCount;

        const biome = BIOMES[(level - 1) % BIOMES.length];
        if (hudBiomeName) hudBiomeName.textContent = biome.name;
        if (hudBiomeDot) {
            hudBiomeDot.style.background = biome.line;
            hudBiomeDot.style.boxShadow = "0 0 10px " + biome.line;
        }
    }

    const soundButtons = document.querySelectorAll(".sound-toggle");
    function showSoundState() { for (const btn of soundButtons) btn.setAttribute("aria-pressed", String(sound.enabled)); }
    function toggleSound() {
        sound.enabled = !sound.enabled;
        writeStorage("prismDashSound", sound.enabled ? "on" : "off");
        sound.prepare();
        showSoundState();
    }
    for (const btn of soundButtons) btn.addEventListener("click", toggleSound);

    document.getElementById("start-camera").addEventListener("click", startCameraMode);
    document.getElementById("start-keyboard").addEventListener("click", startKeyboardMode);
    document.getElementById("error-retry").addEventListener("click", startCameraMode);
    document.getElementById("error-keyboard").addEventListener("click", startKeyboardMode);
    document.getElementById("loading-keyboard").addEventListener("click", startKeyboardMode);
    document.getElementById("error-home").addEventListener("click", function () { showScreen("title"); });
    document.getElementById("calibrate-skip").addEventListener("click", function () { calibrated = true; enterGame(); });
    document.getElementById("pause-button").addEventListener("click", pauseGame);
    document.getElementById("resume-button").addEventListener("click", resumeGame);
    document.getElementById("restart-button").addEventListener("click", startRound);

    function goHome() {
        phase = "idle";
        setOverlay("none");
        showScreen("title");
    }
    document.getElementById("pause-home").addEventListener("click", goHome);
    document.getElementById("over-home").addEventListener("click", goHome);

    document.addEventListener("visibilitychange", function () {
        if (document.hidden && phase === "playing") pauseGame();
    });

    // =================================================================
    //  12. VÒNG LẶP CHÍNH
    // =================================================================
    const panelCanvas = document.getElementById("panel-canvas");
    const panelPen = panelCanvas.getContext("2d");
    const handLost = document.getElementById("hand-lost");

    function mainLoop(now) {
        const deltaMs = lastTime !== null ? Math.min(now - lastTime, 100) : 0;
        lastTime = now;

        drawAmbientBg(now);

        if (currentScreen === "title") {
            drawHero(now);
        } else if (currentScreen === "calibrate") {
            if (brainReady) drawCameraView(calibrateCanvas, calibratePen, "cal-fingers", "cal-fps", "cal-camera-frame");
            updateCalibration(deltaMs, now);
        } else if (currentScreen === "game") {
            updateGameScreen(deltaMs, now);
        }
        window.requestAnimationFrame(mainLoop);
    }

    function updateGameScreen(deltaMs, now) {
        if (controlMode === "camera" && brainReady) {
            drawCameraView(panelCanvas, panelPen, "panel-fingers", "panel-fps", "panel-camera-frame");
        }
        const action = readAction();
        showCommand(action);

        let stepCount = 0;
        if (phase === "countdown") {
            updateCountdown(now);
        } else if (phase === "playing") {
            leftoverMs += deltaMs;
            while (leftoverMs >= STEP_MS && phase === "playing") {
                leftoverMs -= STEP_MS;
                game.step(action);
                stepCount += 1;
                if (game.gameOver) {
                    handleGameEvents(game, now);
                    finishRound(now);
                }
            }
            handleGameEvents(game, now);
            updateHud(false);
        } else if (phase === "over") {
            updateRestartByGesture(deltaMs, now);
            stepCount = Math.round(deltaMs / STEP_MS);
        } else if (phase === "paused") {
            updateResumeByGesture(deltaMs, action);
        }

        if (phase === "playing") updatePauseByGesture(deltaMs, action);

        const st = brainState();
        if (controlMode === "camera" && st !== null && !st.handFound && (phase === "playing" || phase === "countdown")) {
            handMissingMs += deltaMs;
        } else {
            handMissingMs = 0;
        }
        handLost.classList.toggle("is-active", handMissingMs > 1200);

        updateParticles(stepCount, game.getSpeed());
        renderGame(game, now);
    }

    // =================================================================
    //  13. KHỞI TẠO & TƯƠNG TÁC HOVER XEM TRƯỚC CỬ CHỈ
    // =================================================================
    (async function init() {
        initAmbientBg();

        const glyphSlots = document.querySelectorAll("[data-glyph]");
        for (const slot of glyphSlots) {
            const g = Number(slot.dataset.glyph);
            slot.innerHTML = handGlyphSvg(POSES[g], GESTURE_COLORS[g], "#080B1A");
        }

        for (const item of gestureListItems) {
            const g = Number(item.dataset.gesture);
            const col = GESTURE_COLORS[g];
            item.style.setProperty("--accent", col);
            const glyph = item.querySelector(".glyph");
            glyph.style.background = col + "22";
            glyph.style.border = "1px solid " + col + "48";
            glyph.innerHTML = handGlyphSvg(POSES[g], col, "#080B1A");

            // Di chuột vào thẻ cử chỉ -> bàn tay 21 khớp bên trái chuyển ngay sang cử chỉ đó!
            item.addEventListener("mouseenter", function () { heroPinnedGesture = g; });
            item.addEventListener("mouseleave", function () { heroPinnedGesture = null; });
            item.addEventListener("click", function () { heroPinnedGesture = (heroPinnedGesture === g ? null : g); });
        }

        buildClassRows();
        showSoundState();
        updateTitleBest();

        if (!REDUCED_MOTION && window.gsap) {
            window.gsap.from(".title-brand", { opacity: 0, y: -18, scale: 0.96, duration: 0.55, ease: "expo.out" });
            window.gsap.from(".hero-card", { opacity: 0, y: 22, scale: 0.97, duration: 0.58, delay: 0.08, ease: "expo.out" });
            window.gsap.from(".title-deck", { opacity: 0, y: 22, scale: 0.97, duration: 0.58, delay: 0.12, ease: "expo.out" });
            window.gsap.from(".gesture-list li", { opacity: 0, y: 10, duration: 0.38, stagger: 0.04, delay: 0.18, ease: "expo.out", clearProps: "transform" });
            window.gsap.to(".loading-dots span", { y: -7, duration: 0.36, stagger: { each: 0.12, yoyo: true, repeat: -1 }, repeat: -1, ease: "power1.inOut" });
        }

        window.requestAnimationFrame(mainLoop);
    })();
})();
