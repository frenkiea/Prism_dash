import type { BiomePalette, CubeSkin, LevelDefinition, Obstacle } from './types';

export const TILE = 52;

export const BIOMES: BiomePalette[] = [
  {
    id: 'crystal-dawn',
    name: 'Bình Minh Pha Lê',
    skyTop: '#081024',
    skyBottom: '#13274f',
    horizonGlow: '#00d2ff',
    mountainFar: '#0d1b38',
    mountainNear: '#152a54',
    groundFill: '#0b152b',
    groundLine: '#00f0ff',
    gridLine: 'rgba(0, 240, 255, 0.16)',
    accentPrimary: '#00f0ff',
    accentSecondary: '#ffb800',
    hazardCore: '#ff2e63',
    hazardEdge: '#ff8da8',
    blockFill: '#102447',
    blockBorder: '#38bdf8',
  },
  {
    id: 'solar-foundry',
    name: 'Lò Năng Lượng',
    skyTop: '#160b1c',
    skyBottom: '#35142c',
    horizonGlow: '#ff6b35',
    mountainFar: '#210f28',
    mountainNear: '#311535',
    groundFill: '#1a0c20',
    groundLine: '#ff6b35',
    gridLine: 'rgba(255, 107, 53, 0.17)',
    accentPrimary: '#ff7a3d',
    accentSecondary: '#ffd23f',
    hazardCore: '#ff2957',
    hazardEdge: '#ff9ebb',
    blockFill: '#2c1330',
    blockBorder: '#ff924c',
  },
  {
    id: 'emerald-vault',
    name: 'Thung Lũng Lục Bảo',
    skyTop: '#061a1c',
    skyBottom: '#0e3538',
    horizonGlow: '#2ceaa3',
    mountainFar: '#0a2528',
    mountainNear: '#113a3d',
    groundFill: '#071d1f',
    groundLine: '#2ceaa3',
    gridLine: 'rgba(44, 234, 163, 0.16)',
    accentPrimary: '#2ceaa3',
    accentSecondary: '#38bdf8',
    hazardCore: '#ff3864',
    hazardEdge: '#ff96b0',
    blockFill: '#0f3033',
    blockBorder: '#34d399',
  },
  {
    id: 'void-summit',
    name: 'Đỉnh Cao Hư Không',
    skyTop: '#110824',
    skyBottom: '#291352',
    horizonGlow: '#e85cff',
    mountainFar: '#190d35',
    mountainNear: '#26144f',
    groundFill: '#120a26',
    groundLine: '#f05cff',
    gridLine: 'rgba(240, 92, 255, 0.17)',
    accentPrimary: '#f05cff',
    accentSecondary: '#00f5d4',
    hazardCore: '#ff2e63',
    hazardEdge: '#ffa3be',
    blockFill: '#221245',
    blockBorder: '#d946ef',
  },
];

export const DEFAULT_UNLOCKED_SKIN_IDS: readonly string[] = ['adam', 'eva'] as const;

export const CUBE_SKINS: CubeSkin[] = [
  {
    id: 'adam',
    name: 'Adam',
    subtitle: 'Nguyên Thủy · Mặc Định',
    description: 'Trang phục lá rừng nguyên thủy thô sơ, chân trần gọn nhẹ sẵn sàng chinh phục mọi chặng đua.',
    rarity: 'Mặc định',
    price: 0,
    defaultUnlocked: true,
    variant: 'adam',
    primary: '#4ade80',
    secondary: '#14532d',
    glow: '#86efac',
    palette: {
      skin: '#f6c39b',
      skinShade: '#d9986c',
      hair: '#5c3824',
      hairShade: '#3b2114',
      top: '#f6c39b',
      topShade: '#d9986c',
      accent: '#a16207',
      bottom: '#2f8f46',
      bottomShade: '#1b5e2c',
      shoes: '#e5ad82',
      eye: '#18181b',
      prop: '#4ade80',
    },
  },
  {
    id: 'eva',
    name: 'Eva',
    subtitle: 'Nguyên Thủy · Mặc Định',
    description: 'Váy lá xanh mộc mạc cùng đóa hoa rừng nhỏ cài tóc, nhanh nhẹn và thanh thoát.',
    rarity: 'Mặc định',
    price: 0,
    defaultUnlocked: true,
    variant: 'eva',
    primary: '#86efac',
    secondary: '#166534',
    glow: '#f472b6',
    palette: {
      skin: '#fbd1b0',
      skinShade: '#e0a277',
      hair: '#7c4529',
      hairShade: '#4f2815',
      top: '#38a154',
      topShade: '#1f6a34',
      accent: '#f472b6',
      bottom: '#2f8f46',
      bottomShade: '#1b5e2c',
      shoes: '#ebb78f',
      eye: '#1f2937',
      prop: '#fde047',
    },
  },
  {
    id: 'dan-brawler',
    name: 'Võ Sĩ Phố',
    subtitle: 'Arcade · Dan the Man',
    description: 'Băng đô đỏ tung bay và găng tay cận chiến. Tung Liên Hoàn Đấm, Cú Đấm Siêu Cấp và Nộ Khí Arcade.',
    rarity: 'Phổ thông',
    price: 15,
    defaultUnlocked: false,
    variant: 'brawler',
    primary: '#ef4444',
    secondary: '#1e293b',
    glow: '#f87171',
    skills: {
      beamName: 'Liên Hoàn Đấm',
      beamShort: 'LIÊN ĐẤM',
      beamStyle: 'brawler_flurry',
      beamColor: '#ef4444',
      beamOuter: '#991b1b',
      beamGlowRgba: '239, 68, 68',
      orbName: 'Cú Đấm Siêu Cấp',
      orbShort: 'SIÊU QUYỀN',
      orbChargeText: 'TỤ LỰC ĐẤM...',
      ultStyle: 'brawler_fist',
      orbColor: '#f97316',
      orbOuter: '#b91c1c',
      orbCoreTint: '#ffedd5',
      formName: 'Nộ Khí Arcade 10s',
      formShort: 'NỘ KHÍ',
      formColor: '#f87171',
      formAuraHex: '#ef4444',
    },
    palette: {
      skin: '#f7c59f',
      skinShade: '#d99768',
      hair: '#1f2430',
      hairShade: '#0e1118',
      top: '#f8fafc',
      topShade: '#cbd5e1',
      accent: '#ef4444',
      bottom: '#1d4ed8',
      bottomShade: '#1e3a8a',
      shoes: '#334155',
      eye: '#0f172a',
    },
  },
  {
    id: 'steve-miner',
    name: 'Thợ Mỏ Kim Cương',
    subtitle: 'Sinh Tồn · Cổ Điển',
    description: 'Áo xanh ngọc và chiếc cúp kim cương đeo lưng. Ném Cúp Kim Cương Xoáy và giáng Thiên Thạch Kim Cương.',
    rarity: 'Phổ thông',
    price: 25,
    defaultUnlocked: false,
    variant: 'miner',
    primary: '#22d3ee',
    secondary: '#1e3a8a',
    glow: '#67e8f9',
    skills: {
      beamName: 'Cúp Kim Cương Xoáy',
      beamShort: 'CÚP XOÁY',
      beamStyle: 'pickaxe_spin',
      beamColor: '#22d3ee',
      beamOuter: '#0e7490',
      beamGlowRgba: '34, 211, 238',
      orbName: 'Thiên Thạch Kim Cương',
      orbShort: 'KIM CƯƠNG',
      orbChargeText: 'ĐÚC KIM CƯƠNG...',
      ultStyle: 'diamond_quake',
      orbColor: '#38bdf8',
      orbOuter: '#0369a1',
      orbCoreTint: '#cffafe',
      formName: 'Giáp Kim Cương 10s',
      formShort: 'GIÁP KC',
      formColor: '#67e8f9',
      formAuraHex: '#22d3ee',
    },
    palette: {
      skin: '#d9a47c',
      skinShade: '#b87f57',
      hair: '#4a2e1b',
      hairShade: '#2e1b0e',
      top: '#06b6d4',
      topShade: '#0e7490',
      accent: '#22d3ee',
      bottom: '#3730a3',
      bottomShade: '#1e1b4b',
      shoes: '#475569',
      eye: '#1e3a8a',
      prop: '#67e8f9',
    },
  },
  {
    id: 'plumber-hero',
    name: 'Thợ Sửa Ống',
    subtitle: 'Arcade · Huyền Thoại',
    description: 'Mũ đỏ ria mép và áo yếm xanh huyền thoại. Bắn Cầu Lửa Liên Hoàn, Đại Cầu Lửa Sao và hóa Siêu Sao bất tử.',
    rarity: 'Phổ thông',
    price: 30,
    defaultUnlocked: false,
    variant: 'plumber',
    primary: '#ff3b30',
    secondary: '#1d4ed8',
    glow: '#facc15',
    skills: {
      beamName: 'Cầu Lửa Liên Hoàn',
      beamShort: 'CẦU LỬA',
      beamStyle: 'fireball_volley',
      beamColor: '#fb923c',
      beamOuter: '#dc2626',
      beamGlowRgba: '251, 146, 60',
      orbName: 'Đại Cầu Lửa Sao',
      orbShort: 'LỬA SAO',
      orbChargeText: 'HOA LỬA · SAO...',
      ultStyle: 'fire_star_orb',
      orbColor: '#f97316',
      orbOuter: '#b91c1c',
      orbCoreTint: '#fef08a',
      formName: 'Siêu Sao Bất Tử 10s',
      formShort: 'SIÊU SAO',
      formColor: '#fde047',
      formAuraHex: '#facc15',
    },
    palette: {
      skin: '#f8c9a4',
      skinShade: '#d89a6e',
      hair: '#4a2511',
      hairShade: '#2d1407',
      top: '#e11d2e',
      topShade: '#9f1220',
      accent: '#facc15',
      bottom: '#2563eb',
      bottomShade: '#1d4ed8',
      shoes: '#6b3e26',
      eye: '#0f172a',
      prop: '#ffffff',
    },
  },
  {
    id: 'luffy',
    name: 'Luffy Mũ Rơm',
    subtitle: 'One Piece · Bộ Kỹ Năng Riêng',
    description: 'Mũ rơm vàng ruy-băng đỏ huyền thoại. Phóng tay cao su Gomu Jet Pistol, thổi phồng tay bọc Haki tung Đại Quyền Haki khổng lồ và hóa Gear 5: Nika.',
    rarity: 'Hiếm',
    price: 45,
    defaultUnlocked: false,
    variant: 'luffy',
    primary: '#ef4444',
    secondary: '#7f1d1d',
    glow: '#facc15',
    skills: {
      beamName: 'Gomu Jet Pistol',
      beamShort: 'JET PISTOL',
      beamStyle: 'rubber_punch',
      beamColor: '#fb7185',
      beamOuter: '#dc2626',
      beamGlowRgba: '244, 63, 94',
      orbName: 'Đại Quyền Haki',
      orbShort: 'HAKI PUNCH',
      orbChargeText: 'THỔI KHÍ · BỌC HAKI...',
      ultStyle: 'haki_fist',
      orbColor: '#ff1e42',
      orbOuter: '#9f1239',
      orbCoreTint: '#ffe4e6',
      formName: 'Gear 5: Nika 10s',
      formShort: 'GEAR 5 NIKA',
      formColor: '#f8fafc',
      formAuraHex: '#f8fafc',
    },
    palette: {
      skin: '#f7c59f',
      skinShade: '#d6976c',
      hair: '#111827',
      hairShade: '#030712',
      top: '#dc2626',
      topShade: '#991b1b',
      accent: '#facc15',
      bottom: '#1d4ed8',
      bottomShade: '#1e3a8a',
      shoes: '#92400e',
      eye: '#09090b',
      prop: '#facc15',
    },
  },
  {
    id: 'cyber-agent',
    name: 'Đặc Vụ Pha Lê',
    subtitle: 'Prismatic Aura · Đặc Chủng',
    description: 'Kính lăng kính phát quang cùng áo choàng công nghệ cao. Bắn Xung Plasma và khai hỏa Pháo Ion Quỹ Đạo.',
    rarity: 'Hiếm',
    price: 50,
    defaultUnlocked: false,
    variant: 'cyber_agent',
    primary: '#00f0ff',
    secondary: '#0b1930',
    glow: '#38bdf8',
    skills: {
      beamName: 'Xung Plasma',
      beamShort: 'PLASMA',
      beamStyle: 'plasma_bolts',
      beamColor: '#00f0ff',
      beamOuter: '#0284c7',
      beamGlowRgba: '0, 240, 255',
      orbName: 'Pháo Ion Quỹ Đạo',
      orbShort: 'PHÁO ION',
      orbChargeText: 'NẠP PHÁO ION...',
      ultStyle: 'mega_beam',
      orbColor: '#00f0ff',
      orbOuter: '#0284c7',
      orbCoreTint: '#e0f2fe',
      formName: 'Khiên Pha Lê 10s',
      formShort: 'KHIÊN ION',
      formColor: '#38bdf8',
      formAuraHex: '#00f0ff',
    },
    palette: {
      skin: '#f5c7a3',
      skinShade: '#d39b72',
      hair: '#f1f5f9',
      hairShade: '#94a3b8',
      top: '#0f172a',
      topShade: '#020617',
      accent: '#00f0ff',
      bottom: '#1e293b',
      bottomShade: '#0f172a',
      shoes: '#06b6d4',
      eye: '#00f0ff',
    },
  },
  {
    id: 'naruto',
    name: 'Naruto Làng Lá',
    subtitle: 'Naruto · Bộ Kỹ Năng Riêng',
    description: 'Tóc vàng dựng, băng trán Làng Lá cùng Đại Ngọc Rasengan, Phong Độn Rasenshuriken khổng lồ và hóa Trạng Thái Hiền Nhân áo choàng đỏ.',
    rarity: 'Hiếm',
    price: 65,
    defaultUnlocked: false,
    variant: 'naruto',
    primary: '#f97316',
    secondary: '#1c1917',
    glow: '#38bdf8',
    skills: {
      beamName: 'Đại Ngọc Rasengan',
      beamShort: 'RASENGAN',
      beamStyle: 'rasengan_stream',
      beamColor: '#38bdf8',
      beamOuter: '#0284c7',
      beamGlowRgba: '56, 189, 248',
      orbName: 'Rasenshuriken',
      orbShort: 'SHURIKEN',
      orbChargeText: 'PHONG ĐỘN...',
      ultStyle: 'rasenshuriken',
      orbColor: '#22d3ee',
      orbOuter: '#0369a1',
      orbCoreTint: '#ecfeff',
      formName: 'Trạng Thái Hiền Nhân 10s',
      formShort: 'HIỀN NHÂN',
      formColor: '#f87171',
      formAuraHex: '#ef4444',
    },
    palette: {
      skin: '#f8ca9e',
      skinShade: '#d99b66',
      hair: '#facc15',
      hairShade: '#ca8a04',
      top: '#f97316',
      topShade: '#c2410c',
      accent: '#18181b',
      bottom: '#ea580c',
      bottomShade: '#9a3412',
      shoes: '#1e3a8a',
      eye: '#2563eb',
      prop: '#e2e8f0',
    },
  },
  {
    id: 'shadow-ninja',
    name: 'Ninja Bóng Đêm',
    subtitle: 'Ảnh Thuật · Siêu Thanh',
    description: 'Nhẫn phục tím-đen ẩn mình trong bóng tối. Phóng Liên Hoàn Phi Tiêu và tung Đại Phong Ma Kiếm.',
    rarity: 'Sử thi',
    price: 75,
    defaultUnlocked: false,
    variant: 'ninja',
    primary: '#a855f7',
    secondary: '#1e1b4b',
    glow: '#c084fc',
    skills: {
      beamName: 'Liên Hoàn Phi Tiêu',
      beamShort: 'PHI TIÊU',
      beamStyle: 'shuriken_volley',
      beamColor: '#c084fc',
      beamOuter: '#6b21a8',
      beamGlowRgba: '192, 132, 252',
      orbName: 'Đại Phong Ma Kiếm',
      orbShort: 'PHONG MA',
      orbChargeText: 'ẢNH THUẬT...',
      ultStyle: 'shadow_shuriken',
      orbColor: '#a855f7',
      orbOuter: '#581c87',
      orbCoreTint: '#f3e8ff',
      formName: 'Ảnh Thân Bất Tử 10s',
      formShort: 'ẢNH THÂN',
      formColor: '#e879f9',
      formAuraHex: '#a855f7',
    },
    palette: {
      skin: '#f1c29b',
      skinShade: '#cd946b',
      hair: '#1e1b4b',
      hairShade: '#0f0d24',
      top: '#1e1b4b',
      topShade: '#0f0d24',
      accent: '#a855f7',
      bottom: '#171530',
      bottomShade: '#0b091c',
      shoes: '#312e81',
      eye: '#e879f9',
    },
  },
  {
    id: 'ichigo',
    name: 'Tử Thần Hồn Kiếm',
    subtitle: 'Bleach · Trảm Hồn Đao',
    description: 'Tóc cam nhọn, hắc phục Shihakusho cùng đại kiếm Zangetsu. Chém Getsuga Tensho, Hắc Nguyệt: Mugetsu và giải phóng Bankai.',
    rarity: 'Sử thi',
    price: 90,
    defaultUnlocked: false,
    variant: 'ichigo',
    primary: '#f43f5e',
    secondary: '#09090f',
    glow: '#fb7185',
    skills: {
      beamName: 'Getsuga Tensho',
      beamShort: 'GETSUGA',
      beamStyle: 'crescent_slash',
      beamColor: '#fb7185',
      beamOuter: '#be123c',
      beamGlowRgba: '244, 63, 94',
      orbName: 'Hắc Nguyệt: Mugetsu',
      orbShort: 'MUGETSU',
      orbChargeText: 'VÔ NGUYỆT...',
      ultStyle: 'mugetsu_slash',
      orbColor: '#ff1e56',
      orbOuter: '#881337',
      orbCoreTint: '#ffe4e6',
      formName: 'Bankai: Tensa 10s',
      formShort: 'BANKAI',
      formColor: '#fb7185',
      formAuraHex: '#ff1e56',
    },
    palette: {
      skin: '#fae0cb',
      skinShade: '#dab08f',
      hair: '#f97316',
      hairShade: '#c2410c',
      top: '#11131f',
      topShade: '#06070d',
      accent: '#f8fafc',
      bottom: '#0f111c',
      bottomShade: '#05060b',
      shoes: '#dc2626',
      eye: '#78350f',
      prop: '#e2e8f0',
      prop2: '#ef4444',
    },
  },
  {
    id: 'gold-knight',
    name: 'Hiệp Sĩ Hoàng Kim',
    subtitle: 'Chiến Giáp · Mặt Trời',
    description: 'Bộ giáp hoàng kim sáng rực và áo choàng bất khuất. Tung Kiếm Khí Mặt Trời và khai phóng Thánh Kiếm Excalibur.',
    rarity: 'Sử thi',
    price: 100,
    defaultUnlocked: false,
    variant: 'gold_knight',
    primary: '#facc15',
    secondary: '#7f1d1d',
    glow: '#fde047',
    skills: {
      beamName: 'Kiếm Khí Mặt Trời',
      beamShort: 'KIẾM KHÍ',
      beamStyle: 'crescent_slash',
      beamColor: '#fde047',
      beamOuter: '#ca8a04',
      beamGlowRgba: '250, 204, 21',
      orbName: 'Thánh Kiếm Excalibur',
      orbShort: 'EXCALIBUR',
      orbChargeText: 'EXCALIBUR...',
      ultStyle: 'mega_beam',
      orbColor: '#facc15',
      orbOuter: '#b45309',
      orbCoreTint: '#fef9c3',
      formName: 'Thánh Giáp 10s',
      formShort: 'THÁNH GIÁP',
      formColor: '#fde047',
      formAuraHex: '#facc15',
    },
    palette: {
      skin: '#f7c8a0',
      skinShade: '#d59a6a',
      hair: '#713f12',
      hairShade: '#422006',
      top: '#facc15',
      topShade: '#ca8a04',
      accent: '#dc2626',
      bottom: '#eab308',
      bottomShade: '#a16207',
      shoes: '#ca8a04',
      eye: '#fde047',
    },
  },
  {
    id: 'gojo',
    name: 'Gojo Satoru',
    subtitle: 'Jujutsu Kaisen · Bộ Kỹ Năng Riêng',
    description: 'Chú thuật sư mạnh nhất với tóc bạch kim và Lục Nhãn xanh biếc. Tung Thuật Thức: Hách rực đỏ, Hư Thức: Tử và Vô Lượng Không Xứ.',
    rarity: 'Huyền thoại',
    price: 105,
    defaultUnlocked: false,
    variant: 'gojo',
    primary: '#c084fc',
    secondary: '#170d2e',
    glow: '#38bdf8',
    skills: {
      beamName: 'Thuật Thức: Hách',
      beamShort: 'HÁCH',
      beamStyle: 'red_reversal',
      beamColor: '#ff2e63',
      beamOuter: '#dc2626',
      beamGlowRgba: '255, 46, 99',
      orbName: 'Hư Thức: Tử',
      orbShort: 'HƯ THỨC: TỬ',
      orbChargeText: 'THƯƠNG · HÁCH...',
      ultStyle: 'hollow_purple',
      orbColor: '#c084fc',
      orbOuter: '#7c3aed',
      orbCoreTint: '#f5d0fe',
      showGojoCutIn: true,
      formName: 'Vô Lượng Không Xứ 10s',
      formShort: 'KHÔNG XỨ',
      formColor: '#c084fc',
      formAuraHex: '#a855f7',
    },
    palette: {
      skin: '#fbe0cc',
      skinShade: '#dfb394',
      hair: '#f8fafc',
      hairShade: '#94a3b8',
      top: '#1e1b3a',
      topShade: '#0f0d24',
      accent: '#a855f7',
      bottom: '#171530',
      bottomShade: '#0b091c',
      shoes: '#09090f',
      eye: '#38bdf8',
    },
  },
  {
    id: 'goku',
    name: 'Son Goku',
    subtitle: 'Dragon Ball · Bộ Kỹ Năng Riêng',
    description: 'Võ phục Quy Phái cam-xanh huyền thoại. Tung Kamehameha, Quả Cầu Nguyên Khí khổng lồ và hóa Bản Năng Vô Cực bất tử.',
    rarity: 'Huyền thoại',
    price: 110,
    defaultUnlocked: false,
    variant: 'goku',
    primary: '#f97316',
    secondary: '#1d4ed8',
    glow: '#38bdf8',
    skills: {
      beamName: 'Kamehameha',
      beamShort: 'KAMEHAMEHA',
      beamStyle: 'beam',
      beamColor: '#00e5ff',
      beamOuter: '#0284c7',
      beamGlowRgba: '0, 229, 255',
      orbName: 'Quả Cầu Nguyên Khí',
      orbShort: 'NGUYÊN KHÍ',
      orbChargeText: 'TỤ NGUYÊN KHÍ...',
      ultStyle: 'spirit_bomb',
      orbColor: '#60a5fa',
      orbOuter: '#1d4ed8',
      orbCoreTint: '#e0f2fe',
      formName: 'Bản Năng Vô Cực 10s',
      formShort: 'VÔ CỰC UI',
      formColor: '#f1f5f9',
      formAuraHex: '#e0f2fe',
    },
    palette: {
      skin: '#f6c39b',
      skinShade: '#d5966a',
      hair: '#0f172a',
      hairShade: '#020617',
      top: '#f97316',
      topShade: '#c2410c',
      accent: '#1d4ed8',
      bottom: '#ea580c',
      bottomShade: '#9a3412',
      shoes: '#1d4ed8',
      eye: '#09090b',
    },
  },
  {
    id: 'vegeta',
    name: 'Vegeta',
    subtitle: 'Dragon Ball · Bộ Kỹ Năng Riêng',
    description: 'Hoàng tử Saiyan trong chiến giáp trắng-vàng. Xả mưa Ki Blast Liên Hoàn, khai hỏa chùm tia Final Flash siêu khổng lồ và hóa SSJ Blue Tiến Hóa.',
    rarity: 'Huyền thoại',
    price: 120,
    defaultUnlocked: false,
    variant: 'vegeta',
    primary: '#38bdf8',
    secondary: '#1e3a8a',
    glow: '#facc15',
    skills: {
      beamName: 'Ki Blast Liên Hoàn',
      beamShort: 'KI BLAST',
      beamStyle: 'ki_blast_volley',
      beamColor: '#fde047',
      beamOuter: '#f59e0b',
      beamGlowRgba: '250, 204, 21',
      orbName: 'Final Flash',
      orbShort: 'FINAL FLASH',
      orbChargeText: 'FINAL FLASH...',
      ultStyle: 'mega_beam',
      orbColor: '#facc15',
      orbOuter: '#ca8a04',
      orbCoreTint: '#fef9c3',
      formName: 'SSJ Blue Tiến Hóa 10s',
      formShort: 'SSJ BLUE',
      formColor: '#38bdf8',
      formAuraHex: '#38bdf8',
    },
    palette: {
      skin: '#f6c39b',
      skinShade: '#d49469',
      hair: '#0f172a',
      hairShade: '#020617',
      top: '#1d4ed8',
      topShade: '#172554',
      accent: '#facc15',
      bottom: '#1d4ed8',
      bottomShade: '#172554',
      shoes: '#f8fafc',
      eye: '#09090b',
    },
  },
  {
    id: 'eren',
    name: 'Eren Yeager',
    subtitle: 'Attack on Titan · Bộ Kỹ Năng Riêng',
    description:
      'Chiến binh Trinh Sát Đoàn khoác áo choàng Đôi Cánh Tự Do. Lướt chém bằng Bộ Cơ Động rồi quay về, cắn tay nổ sét dọc hóa Titan Tiến Công khổng lồ bất tử và kích hoạt Rung Chấn hóa Titan Thủy Tổ.',
    rarity: 'Huyền thoại',
    price: 135,
    defaultUnlocked: false,
    variant: 'eren',
    primary: '#16a34a',
    secondary: '#92400e',
    glow: '#facc15',
    skills: {
      beamName: 'Chém Bộ Cơ Động',
      beamShort: 'BỘ CƠ ĐỘNG',
      beamStyle: 'odm_slash',
      beamColor: '#34d399',
      beamOuter: '#065f46',
      beamGlowRgba: '52, 211, 153',
      orbName: 'Vụ Nổ Titan',
      orbShort: 'VỤ NỔ TITAN',
      orbChargeText: 'HÓA TITAN TIẾN CÔNG...',
      ultStyle: 'titan_explosion',
      orbColor: '#facc15',
      orbOuter: '#b45309',
      orbCoreTint: '#fef9c3',
      formName: 'Titan Thủy Tổ 10s',
      formShort: 'THỦY TỔ',
      formColor: '#4ade80',
      formAuraHex: '#facc15',
    },
    palette: {
      skin: '#f5cfb4',
      skinShade: '#cc9978',
      hair: '#3b2416',
      hairShade: '#24140b',
      top: '#a1622f',
      topShade: '#78441e',
      accent: '#166534',
      bottom: '#f1f5f9',
      bottomShade: '#cbd5e1',
      shoes: '#451a03',
      eye: '#10b981',
      prop: '#15803d',
      prop2: '#e2e8f0',
    },
  },
  {
    id: 'armin',
    name: 'Armin Arlert',
    subtitle: 'Attack on Titan · Bộ Kỹ Năng Riêng',
    description:
      'Chiến binh Trinh Sát Đoàn sở hữu sức mạnh Titan Đại Hình. Lướt chém Bộ Cơ Động như Eren, cắn tay nổ sét hóa Titan Đại Hình cao gấp 2,5 lần Tiến Công bất tử, và kích hoạt [B] hóa Đại Hình với thời gian duy trì lâu hơn.',
    rarity: 'Huyền thoại',
    price: 140,
    defaultUnlocked: false,
    variant: 'armin',
    primary: '#ef4444',
    secondary: '#facc15',
    glow: '#fb923c',
    skills: {
      beamName: 'Chém Bộ Cơ Động',
      beamShort: 'BỘ CƠ ĐỘNG',
      beamStyle: 'odm_slash',
      beamColor: '#34d399',
      beamOuter: '#065f46',
      beamGlowRgba: '52, 211, 153',
      orbName: 'Vụ Nổ Đại Hình',
      orbShort: 'ĐẠI HÌNH',
      orbChargeText: 'CẮN TAY HÓA ĐẠI HÌNH...',
      ultStyle: 'titan_explosion',
      orbColor: '#fb923c',
      orbOuter: '#991b1b',
      orbCoreTint: '#fef08a',
      formName: 'Titan Đại Hình 10s',
      formShort: 'ĐẠI HÌNH',
      formColor: '#fb923c',
      formAuraHex: '#ef4444',
    },
    palette: {
      skin: '#fbe0ca',
      skinShade: '#d9a788',
      hair: '#fde047',
      hairShade: '#ca8a04',
      top: '#a1622f',
      topShade: '#78441e',
      accent: '#15803d',
      bottom: '#f1f5f9',
      bottomShade: '#cbd5e1',
      shoes: '#451a03',
      eye: '#38bdf8',
      prop: '#15803d',
      prop2: '#e2e8f0',
    },
  },
  {
    id: 'prism-king',
    name: 'Vua Lăng Kính',
    subtitle: 'Huyền Thoại · Tối Thượng',
    description: 'Vương miện ánh sáng và áo choàng hoàng gia. Phóng Lăng Kính Quang Xạ và đại pháo Thiên Hà Lăng Kính.',
    rarity: 'Huyền thoại',
    price: 150,
    defaultUnlocked: false,
    variant: 'prism_king',
    primary: '#facc15',
    secondary: '#4c1d95',
    glow: '#a855f7',
    skills: {
      beamName: 'Lăng Kính Quang Xạ',
      beamShort: 'QUANG XẠ',
      beamStyle: 'prism_beam',
      beamColor: '#facc15',
      beamOuter: '#a855f7',
      beamGlowRgba: '250, 204, 21',
      orbName: 'Thiên Hà Lăng Kính',
      orbShort: 'THIÊN HÀ',
      orbChargeText: 'QUANG PHỔ TỐI THƯỢNG...',
      ultStyle: 'prism_mega_beam',
      orbColor: '#38bdf8',
      orbOuter: '#7c3aed',
      orbCoreTint: '#fef9c3',
      formName: 'Hào Quang Tối Thượng 10s',
      formShort: 'HÀO QUANG',
      formColor: '#fde047',
      formAuraHex: '#a855f7',
    },
    palette: {
      skin: '#f9d5b8',
      skinShade: '#d9a681',
      hair: '#f1f5f9',
      hairShade: '#94a3b8',
      top: '#1e3a8a',
      topShade: '#172554',
      accent: '#facc15',
      bottom: '#1e40af',
      bottomShade: '#172554',
      shoes: '#facc15',
      eye: '#00f0ff',
    },
  },
];

export const CHARACTER_SKINS = CUBE_SKINS;

let obsCounter = 0;
function uid(prefix: string): string {
  obsCounter += 1;
  return `${prefix}_${obsCounter}`;
}

function spike(tx: number, ty = 0): Obstacle {
  return { id: uid('sp'), kind: 'spike', x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
}

function doubleSpike(tx: number, ty = 0): Obstacle {
  return { id: uid('dsp'), kind: 'double_spike', x: tx * TILE, y: ty * TILE, w: TILE * 2, h: TILE };
}

function tripleSpike(tx: number, ty = 0): Obstacle {
  return { id: uid('tsp'), kind: 'triple_spike', x: tx * TILE, y: ty * TILE, w: TILE * 2.75, h: TILE };
}

/** Tall spire (~2.15 tiles tall): requires Double Jump (Xòe tay) to clear cleanly */
function tallSpike(tx: number, ty = 0): Obstacle {
  return { id: uid('tall'), kind: 'tall_spike', x: tx * TILE, y: ty * TILE, w: TILE * 1.15, h: TILE * 2.1 };
}

function block(tx: number, ty: number, tw = 1, th = 1): Obstacle {
  return { id: uid('blk'), kind: 'block', x: tx * TILE, y: ty * TILE, w: tw * TILE, h: th * TILE };
}

function movingPlatform(
  tx: number,
  ty: number,
  tw: number,
  ampY: number,
  speed = 2.4,
  phase = 0
): Obstacle {
  return {
    id: uid('mpl'),
    kind: 'moving_platform',
    x: tx * TILE,
    y: ty * TILE,
    w: tw * TILE,
    h: TILE * 0.55,
    moveAmpY: ampY,
    moveSpeed: speed,
    movePhase: phase,
  };
}

function sawblade(tx: number, ty: number, sizeTiles = 1.4, ampY = 0, speed = 2.6, phase = 0): Obstacle {
  const s = sizeTiles * TILE;
  return {
    id: uid('saw'),
    kind: 'sawblade',
    x: tx * TILE,
    y: ty * TILE,
    w: s,
    h: s,
    moveAmpY: ampY,
    moveSpeed: speed,
    movePhase: phase,
  };
}

/** Suspended low laser beam: bottom at y = 32px (standing cube is 44px -> hits; ducking cube is 22px -> glides safely underneath!) */
function overheadBeam(tx: number, tw = 3.5): Obstacle {
  return {
    id: uid('beam'),
    kind: 'overhead_beam',
    x: tx * TILE,
    y: 32,
    w: tw * TILE,
    h: TILE * 1.2,
  };
}

function pit(tx: number, tw = 3): Obstacle {
  return { id: uid('pit'), kind: 'pit', x: tx * TILE, y: -TILE * 2, w: tw * TILE, h: TILE * 2 };
}

function jumpPad(tx: number, ty = 0): Obstacle {
  return { id: uid('pad'), kind: 'jump_pad', x: tx * TILE, y: ty * TILE, w: TILE * 1.05, h: 18 };
}

function jumpOrb(tx: number, ty: number): Obstacle {
  return { id: uid('orb'), kind: 'jump_orb', x: tx * TILE, y: ty * TILE, w: 46, h: 46 };
}

function portal(tx: number, targetBiome: number, targetSpeed: number): Obstacle {
  return {
    id: uid('prt'),
    kind: 'portal',
    x: tx * TILE,
    y: 0,
    w: TILE * 0.9,
    h: TILE * 4.8,
    targetBiome,
    targetSpeed,
  };
}

function coin(tx: number, ty: number): Obstacle {
  return { id: uid('coin'), kind: 'coin', x: tx * TILE, y: ty * TILE, w: 36, h: 36 };
}

/** Glowing Energy Core pickup (+20 energy; 5 orbs = 100% -> 10s Invincibility!) */
function energy(tx: number, ty = 0.35): Obstacle {
  return { id: uid('nrg'), kind: 'energy', x: tx * TILE, y: ty * TILE, w: 36, h: 36 };
}

/** Single Ki energy bullet pickup (+1 ammo, max 6; 3 bullets = 1 Kamehameha) */
function ammo(tx: number, ty = 0.25): Obstacle {
  return { id: uid('ammo'), kind: 'ammo', x: tx * TILE, y: ty * TILE, w: 34, h: 34 };
}

function signpost(tx: number, hint: 'run' | 'jump' | 'double_jump' | 'duck'): Obstacle {
  return { id: uid('sign'), kind: 'signpost', x: tx * TILE, y: 0, w: TILE, h: TILE * 1.6, hint };
}

function buildLevel1(): LevelDefinition {
  // Generous opening safe runway (~18 tiles = 936px, > 2.5s at 350 px/s!)
  const obstacles: Obstacle[] = [
    coin(5, 0.3),
    coin(7, 0.3),
    ammo(9, 0.25),
    energy(11.2, 0.35),
    signpost(13, 'jump'),
    coin(18, 1.9),
    spike(18, 0),
    ammo(22, 0.25),
    coin(24, 0.3),
    spike(26, 0),
    coin(26, 1.9),
    energy(30.5, 0.35),

    // Simple stepped platform
    block(34, 0, 3, 1),
    ammo(35.2, 1.25),
    coin(36.4, 1.3),
    block(40, 0, 3, 1.8),
    coin(40.8, 2.9),
    coin(42.1, 2.9),

    // First tall crystal spire teaching 2 ngón (Double Jump)
    energy(45.5, 0.35),
    signpost(48, 'double_jump'),
    tallSpike(53, 0),
    coin(53.2, 3.3),
    ammo(56.8, 0.25),

    // Low laser beam teaching Xòe cả bàn tay (Lép xuống)
    signpost(59.5, 'duck'),
    overheadBeam(64, 4.5),
    coin(65.2, 0.08),
    coin(66.9, 0.08),
    ammo(70.5, 0.25),

    // Rhythmic spikes + jump pad combo
    energy(72.2, 0.35),
    spike(74, 0),
    ammo(78.5, 0.25),
    coin(80.5, 0.3),
    doubleSpike(83, 0),
    coin(83.6, 2.1),
    energy(88.5, 0.35),
    jumpPad(92, 0),
    block(95.8, 2.2, 4.2, 0.8),
    coin(96.8, 3.6),
    coin(98.2, 3.6),
    ammo(104, 0.25),

    // Biome shift to Emerald Vault
    portal(108, 2, 1.08),
    coin(112, 0.3),
    energy(114, 0.35),

    // Pit + Mid-air Jump Orb
    pit(117, 5),
    jumpOrb(119.3, 1.8),
    coin(119.4, 3.3),
    ammo(125.5, 0.25),

    // Sawblade corridor & ducking + double jump finale
    sawblade(130, 0.05, 1.35),
    energy(134, 0.35),
    signpost(136, 'duck'),
    overheadBeam(140, 4),
    coin(141.5, 0.08),
    ammo(146.5, 0.25),
    block(150, 0, 3, 1),
    spike(151, 1),
    energy(156, 0.35),
    tallSpike(160, 0),
    coin(160.2, 3.6),
    ammo(165.5, 0.25),

    // Clean finish climb
    jumpPad(170, 0),
    block(174.2, 2, 4.2, 0.8),
    coin(175.4, 3.3),
    coin(177.0, 3.3),
    ammo(181.5, 0.25),
    energy(183.5, 0.35),
    doubleSpike(186, 0),
    coin(191, 0.3),
    spike(195, 0),
    coin(199, 0.3),
    coin(201, 0.3),
  ];

  return {
    id: 'level-1',
    index: 0,
    name: 'Khởi Hành',
    subtitle: 'Làm quen cử chỉ AI · 1 ngón nhảy, 2 ngón nhảy đôi & Xòe tay lép xuống',
    difficulty: 'Dễ',
    difficultyStars: 1,
    bpm: 122,
    baseSpeed: 350,
    initialBiome: 0,
    length: 208 * TILE,
    isEndless: false,
    obstacles,
    totalCoins: obstacles.filter((o) => o.kind === 'coin').length,
  };
}

function buildLevel2(): LevelDefinition {
  const obstacles: Obstacle[] = [
    coin(6, 0.3),
    coin(8, 0.3),
    ammo(10, 0.25),
    energy(12, 0.35),
    signpost(14, 'jump'),
    doubleSpike(19, 0),
    coin(19.6, 2.1),
    ammo(23.5, 0.25),
    block(27, 0, 2.5, 1),
    coin(28, 1.35),
    block(33, 0, 3, 2),
    ammo(34.2, 2.25),
    energy(38.5, 0.35),
    tallSpike(42, 0),
    coin(42.2, 3.7),

    // Overhead laser + instant single spike
    ammo(45.5, 0.25),
    signpost(47.5, 'duck'),
    overheadBeam(51, 4.5),
    coin(52.2, 0.08),
    coin(54.0, 0.08),
    ammo(57.8, 0.25),
    spike(61, 0),
    energy(63.8, 0.35),
    ammo(65.5, 0.25),

    // Sawblade canyon with jump orb
    pit(69, 6),
    sawblade(70.5, -0.3, 1.35),
    jumpOrb(72, 1.8),
    coin(72.1, 3.3),
    coin(77.5, 0.3),
    energy(79.5, 0.35),

    // Moving platform bridge
    pit(82, 9),
    movingPlatform(84, 1.2, 2.8, 34, 2.1, 0),
    coin(85.2, 2.8),
    movingPlatform(88.5, 1.8, 2.4, 34, 2.1, Math.PI),
    coin(89.2, 3.6),
    ammo(94, 0.25),
    coin(96, 0.3),

    // Speed & Biome shift -> Void Summit
    portal(98, 3, 1.14),

    // Triple spike (Double Jump!) & oscillating sawblade
    ammo(102, 0.25),
    signpost(104, 'double_jump'),
    tripleSpike(109, 0),
    coin(110.2, 2.6),
    energy(113, 0.35),
    ammo(115, 0.25),
    sawblade(120, 1.2, 1.4, 52, 2.7, 0),
    ammo(125.5, 0.25),
    overheadBeam(129, 4.5),
    coin(130.5, 0.08),
    coin(132.2, 0.08),
    energy(136, 0.35),

    // Jump pad chain onto elevated deck
    jumpPad(139, 0),
    block(143.5, 2.3, 4.5, 0.8),
    coin(144.2, 3.6),
    spike(145.5, 3.1),
    block(154, 1.2, 3.5, 0.8),
    ammo(155.4, 2.25),
    coin(156.6, 2.35),
    energy(160.5, 0.35),
    tallSpike(164, 0),
    coin(164.2, 3.6),
    ammo(169, 0.25),

    // Double orb leap over giant chasm
    pit(173, 10),
    jumpOrb(175.5, 1.7),
    jumpOrb(179.5, 2.5),
    coin(179.5, 4.2),
    energy(185, 0.35),

    // Final sprint
    ammo(187, 0.25),
    doubleSpike(191, 0),
    coin(194.5, 0.3),
    ammo(196.5, 0.25),
    sawblade(201, 0.1, 1.45),
    energy(204.5, 0.35),
    ammo(207, 0.25),
    tripleSpike(212, 0),
    coin(217, 0.3),
    coin(219, 0.3),
    coin(221, 0.3),
  ];

  return {
    id: 'level-2',
    index: 1,
    name: 'Nhịp Điệu',
    subtitle: 'Bệ di chuyển, lưỡi cưa xoay & vòng năng lượng',
    difficulty: 'Trung Bình',
    difficultyStars: 2,
    bpm: 136,
    baseSpeed: 390,
    initialBiome: 1,
    length: 226 * TILE,
    isEndless: false,
    obstacles,
    totalCoins: obstacles.filter((o) => o.kind === 'coin').length,
  };
}

function buildLevel3(): LevelDefinition {
  const obstacles: Obstacle[] = [
    coin(6, 0.3),
    coin(8, 0.3),
    ammo(10, 0.25),
    energy(13, 0.35),
    doubleSpike(18, 0),
    coin(18.5, 2.2),
    ammo(23, 0.25),
    tallSpike(27, 0),
    coin(27.2, 3.5),
    ammo(31.2, 0.25),
    overheadBeam(34, 4.2),
    coin(35.3, 0.08),
    coin(37.0, 0.08),
    ammo(40.8, 0.25),
    energy(42.5, 0.35),
    spike(44, 0),
    ammo(47.8, 0.25),

    // Escalator platforms + coin
    block(51, 0, 2.2, 1),
    coin(51.8, 1.4),
    block(56.5, 0, 2.2, 2.1),
    ammo(57.3, 2.35),
    block(62, 0, 2.6, 3.1),
    coin(62.8, 4.4),
    coin(64.0, 4.4),
    sawblade(68, 1.3, 1.5, 60, 3.0, 0),
    energy(71.5, 0.35),

    // Pit + orb + tall spire landing
    pit(74, 7),
    jumpOrb(76.8, 1.9),
    coin(77, 3.4),
    ammo(83.5, 0.25),
    tripleSpike(87, 0),
    coin(88.2, 2.6),
    ammo(92.5, 0.25),

    // First Portal -> Crystal Dawn high tempo
    portal(96, 0, 1.15),
    energy(99.5, 0.35),

    overheadBeam(103, 5),
    coin(104.5, 0.08),
    coin(106.5, 0.08),
    ammo(110.2, 0.25),
    tallSpike(114, 0),
    coin(114.2, 3.6),
    ammo(118.5, 0.25),
    energy(120.2, 0.35),
    jumpPad(122, 0),
    block(127, 2.4, 3.8, 0.8),
    coin(128.5, 3.6),
    jumpOrb(134.8, 2.9),
    block(139, 3.0, 4, 0.8),
    coin(140.4, 4.6),
    coin(141.8, 4.6),

    // Oscillating twin sawblades
    ammo(146, 0.25),
    sawblade(150, 0.8, 1.4, 48, 2.8, 0),
    energy(153, 0.35),
    ammo(155, 0.25),
    sawblade(159, 1.6, 1.4, 56, 2.8, Math.PI),
    ammo(163.5, 0.25),

    // Second Portal -> Solar Foundry
    portal(167, 1, 1.22),
    coin(170.5, 0.3),
    energy(172, 0.35),

    // Moving platform gauntlet
    pit(174, 13),
    movingPlatform(176, 1.2, 2.6, 38, 2.5, 0),
    coin(177.1, 2.9),
    jumpOrb(181, 2.4),
    movingPlatform(183.5, 1.7, 2.6, 40, 2.5, Math.PI * 0.7),
    coin(184.5, 3.4),

    // Rapid AI gesture test: Run -> Double Jump -> Run -> Jump
    ammo(189.8, 0.25),
    overheadBeam(193, 4.5),
    coin(194.8, 0.08),
    ammo(199.5, 0.25),
    energy(201.2, 0.35),
    tallSpike(203, 0),
    ammo(207.8, 0.25),
    overheadBeam(211, 4.2),
    coin(212.5, 0.08),
    ammo(217.5, 0.25),
    doubleSpike(221, 0),
    coin(222, 2.8),
    energy(225.2, 0.35),
    ammo(227.5, 0.25),
    tripleSpike(232, 0),
    coin(235.8, 0.3),
    ammo(238.5, 0.25),
    sawblade(243, 0.1, 1.5),
    coin(248, 0.3),
    coin(250, 0.3),
    coin(252, 0.3),
  ];

  return {
    id: 'level-3',
    index: 2,
    name: 'Đấu Trường AI',
    subtitle: 'Tốc độ cao · Kết hợp 1 ngón, 2 ngón & Xòe tay lép xuống liên hoàn',
    difficulty: 'Khó',
    difficultyStars: 3,
    bpm: 148,
    baseSpeed: 425,
    initialBiome: 3,
    length: 256 * TILE,
    isEndless: false,
    obstacles,
    totalCoins: obstacles.filter((o) => o.kind === 'coin').length,
  };
}

function buildEndlessLevel(): LevelDefinition {
  const initialObstacles: Obstacle[] = [
    coin(5.5, 0.3),
    ammo(9, 0.25),
    energy(11, 0.35),
    signpost(13, 'jump'),
    spike(18, 0),
    coin(18, 1.9),
    ammo(22.5, 0.25),
    block(26, 0, 3, 1),
    coin(27.2, 1.35),
    ammo(31.2, 0.25),
    signpost(33, 'double_jump'),
    tallSpike(38, 0),
    coin(38.2, 3.4),
  ];
  return {
    id: 'endless',
    index: 3,
    name: 'Vô Tận',
    subtitle: 'Sinh chướng ngại vật liên tục · Phá kỷ lục khoảng cách',
    difficulty: 'Vô Tận',
    difficultyStars: 3,
    bpm: 132,
    baseSpeed: 375,
    initialBiome: 2,
    length: 1_000_000,
    isEndless: true,
    obstacles: initialObstacles,
    totalCoins: 999,
  };
}

export const LEVELS: LevelDefinition[] = [
  buildLevel1(),
  buildLevel2(),
  buildLevel3(),
  buildEndlessLevel(),
];

export function cloneLevelObstacles(level: LevelDefinition): Obstacle[] {
  return level.obstacles.map((o) => ({ ...o, consumed: false, destroyed: false }));
}

/**
 * Generates the next handcrafted endless pattern chunk starting at startX (in world px).
 * Deterministic with respect to chunkIndex so tests and demos stay fair and varied.
 */
export function generateEndlessChunk(
  startX: number,
  chunkIndex: number
): { obstacles: Obstacle[]; nextX: number } {
  const tx = startX / TILE;
  const pattern = chunkIndex % 7;
  const items: Obstacle[] = [];

  if (chunkIndex > 0 && chunkIndex % 5 === 0) {
    const nextBiome = (chunkIndex / 5) % BIOMES.length;
    const speedBoost = Math.min(1.38, 1 + chunkIndex * 0.015);
    items.push(portal(tx + 2, nextBiome, speedBoost));
  }

  const base = tx + 5;
  switch (pattern) {
    case 0:
      items.push(
        doubleSpike(base, 0),
        coin(base + 0.6, 2.1),
        ammo(base + 4.5, 0.25),
        energy(base + 6.2, 0.35),
        block(base + 8, 0, 3, 1.2),
        coin(base + 8.8, 2.5),
        coin(base + 10.1, 2.5)
      );
      return { obstacles: items, nextX: (base + 16) * TILE };
    case 1:
      items.push(
        tallSpike(base, 0),
        coin(base + 0.2, 3.4),
        ammo(base + 4, 0.25),
        overheadBeam(base + 7, 4.2),
        coin(base + 8.5, 0.08),
        energy(base + 13.5, 0.35)
      );
      return { obstacles: items, nextX: (base + 17) * TILE };
    case 2:
      items.push(
        ammo(base - 2.2, 0.25),
        pit(base, 6),
        jumpOrb(base + 2.6, 1.8),
        coin(base + 2.6, 3.4),
        coin(base + 8.2, 0.3),
        coin(base + 9.8, 0.3)
      );
      return { obstacles: items, nextX: (base + 13) * TILE };
    case 3:
      items.push(
        energy(base - 2, 0.35),
        jumpPad(base, 0),
        block(base + 4.2, 2.2, 4.2, 0.8),
        coin(base + 5.5, 3.5),
        coin(base + 7.1, 3.5),
        ammo(base + 11, 0.25),
        sawblade(base + 14, 1.0, 1.4, 46, 2.5, chunkIndex)
      );
      return { obstacles: items, nextX: (base + 21) * TILE };
    case 4:
      items.push(
        ammo(base - 2.2, 0.25),
        pit(base, 9),
        movingPlatform(base + 1.8, 1.2, 2.8, 34, 2.3, 0),
        coin(base + 2.9, 2.8),
        movingPlatform(base + 5.8, 1.8, 2.4, 34, 2.3, Math.PI),
        energy(base + 11.2, 0.35)
      );
      return { obstacles: items, nextX: (base + 15) * TILE };
    case 5:
      items.push(
        tripleSpike(base, 0),
        coin(base + 1.2, 2.5),
        ammo(base + 6.2, 0.25),
        sawblade(base + 10, 0.08, 1.4),
        coin(base + 13.5, 0.3)
      );
      return { obstacles: items, nextX: (base + 17) * TILE };
    default:
      items.push(
        overheadBeam(base, 4.5),
        coin(base + 1.5, 0.08),
        energy(base + 5.2, 0.35),
        ammo(base + 6.8, 0.25),
        doubleSpike(base + 10, 0),
        coin(base + 14.5, 0.3),
        tallSpike(base + 19, 0),
        coin(base + 19.2, 3.7)
      );
      return { obstacles: items, nextX: (base + 26) * TILE };
  }
}

/**
 * Dedicated Practice / Skill-Test Room:
 * Calm speed, zero coins (no wallet farming), dense destructible targets for [F] & [Q] showcase.
 */
function buildTrainingLevel(): LevelDefinition {
  const initialObstacles: Obstacle[] = [
    // Target cluster 1: spikes & double spikes right ahead for instant [F] testing
    spike(11, 0),
    doubleSpike(15, 0),
    block(20, 0, 2.2, 1.4),
    tallSpike(25, 0),
    // Target cluster 2: moving platform + sawblade + pit to test [Q] bridge & moving-platform break
    pit(30, 8),
    movingPlatform(31.8, 1.3, 2.6, 32, 2.2, 0),
    movingPlatform(35.2, 1.9, 2.4, 32, 2.2, Math.PI),
    sawblade(41, 0.8, 1.45, 40, 2.4, 0),
    // Target cluster 3: low overhead beam + triple spike wall
    overheadBeam(46, 4.2),
    tripleSpike(53, 0),
    block(58, 0, 2.4, 2.2),
  ];
  return {
    id: 'training',
    index: -1,
    name: 'Phòng Luyện',
    subtitle: 'Vô hạn đạn · Bất tử hoàn toàn · Test mọi kỹ năng & skin',
    difficulty: 'Vô Tận',
    difficultyStars: 1,
    bpm: 126,
    baseSpeed: 335,
    initialBiome: 0,
    length: 1_000_000,
    isEndless: true,
    obstacles: initialObstacles,
    totalCoins: 0,
  };
}

export const TRAINING_LEVEL: LevelDefinition = buildTrainingLevel();

/**
 * Generates varied, target-rich obstacle chunks for the Training Room (no coins/ammo/energy clutter).
 */
export function generateTrainingChunk(
  startX: number,
  chunkIndex: number
): { obstacles: Obstacle[]; nextX: number } {
  const tx = startX / TILE;
  const pattern = chunkIndex % 4;
  const items: Obstacle[] = [];

  // Smoothly cycle arena backdrops every 4 chunks while keeping testing speed comfortable
  if (chunkIndex > 0 && chunkIndex % 4 === 0) {
    const nextBiome = (chunkIndex / 4) % BIOMES.length;
    items.push(portal(tx + 1.5, nextBiome, 1.0));
  }

  const base = tx + 4.5;
  switch (pattern) {
    case 0:
      // Dense ground wall: ideal for [F] 20m skill & [Q] 60m cleave
      items.push(
        doubleSpike(base, 0),
        spike(base + 4.5, 0),
        block(base + 8, 0, 2.2, 1.2),
        block(base + 11.2, 0, 2.2, 2.2),
        tallSpike(base + 15.5, 0),
        tripleSpike(base + 19.5, 0)
      );
      return { obstacles: items, nextX: (base + 25) * TILE };
    case 1:
      // Pit + moving platforms + floating sawblade: test [Q] protective pit bridge & platform break
      items.push(
        pit(base, 8.5),
        movingPlatform(base + 1.4, 1.2, 2.6, 36, 2.3, 0),
        movingPlatform(base + 5.2, 1.8, 2.6, 36, 2.3, Math.PI),
        sawblade(base + 11.5, 1.1, 1.5, 48, 2.6, chunkIndex),
        doubleSpike(base + 16, 0)
      );
      return { obstacles: items, nextX: (base + 21) * TILE };
    case 2:
      // Laser beams + stacked blocks + jump pad showcase
      items.push(
        overheadBeam(base, 4.4),
        tallSpike(base + 7.5, 0),
        jumpPad(base + 11.5, 0),
        block(base + 15.5, 2.0, 3.6, 0.9),
        spike(base + 17.0, 2.9),
        sawblade(base + 21.5, 0.2, 1.45)
      );
      return { obstacles: items, nextX: (base + 26) * TILE };
    default:
      // Giant destruction row for watching 60m ultimates shred everything
      items.push(
        sawblade(base, 0.7, 1.4, 42, 2.8, 0),
        doubleSpike(base + 4.5, 0),
        tallSpike(base + 8.5, 0),
        overheadBeam(base + 12, 4.0),
        block(base + 18, 0, 2.4, 1.6),
        sawblade(base + 22, 1.6, 1.45, 50, 2.8, Math.PI),
        tripleSpike(base + 26, 0)
      );
      return { obstacles: items, nextX: (base + 31) * TILE };
  }
}

