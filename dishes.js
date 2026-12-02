/**
 * 干饭签菜品数据库与肖像绘制引擎
 * 确保 4 个时段 × 6 个口味（共 24 组）均有充足候选菜品，无空池死锁。
 */

window.EAT_DATA = (() => {
  const MEALS = [
    { id: "breakfast", label: "早餐", hours: "05–10", start: 5, end: 10 },
    { id: "lunch", label: "午餐", hours: "10–15", start: 10, end: 15 },
    { id: "dinner", label: "晚餐", hours: "15–22", start: 15, end: 22 },
    { id: "supper", label: "夜宵", hours: "22–05", start: 22, end: 5 }
  ];

  const TASTES = [
    { id: "any", label: "随缘", desc: "全凭天意安排" },
    { id: "spicy", label: "想吃辣", desc: "红油麻辣超下饭" },
    { id: "light", label: "清淡点", desc: "暖胃少油无负担" },
    { id: "fast", label: "快点吃", desc: "10分钟内火速开饭" },
    { id: "treat", label: "犒劳自己", desc: "狠狠加鸡腿的一顿" },
    { id: "solo", label: "一人食", desc: "独自干饭也超香" }
  ];

  const CUSTOM_EMOJIS = ["🍚", "🍜", "🍲", "🥟", "🍗", "🍔", "🍣", "🥗", "🍢", "🥘"];

  const RARITY_ORDER = { N: 1, R: 2, SR: 3, SSR: 4, UR: 5 };

  const TAG_DESCRIPTIONS = {
    spicy: { r: "R", title: "热辣开胃", desc: "辣椒素刺激多巴胺分泌，米饭自动续碗。" },
    light: { r: "N", title: "清润舒胃", desc: "少油低负担，吃完一下午都不犯困。" },
    fast: { r: "N", title: "极速出餐", desc: "赶时间或饿到前胸贴后背时的救命优选。" },
    treat: { r: "SSR", title: "犒劳仪式", desc: "今天辛苦了，这顿配得上所有的好心情。" },
    solo: { r: "R", title: "一人食友好", desc: "分量刚刚好，一个人坐下也能吃得坦然又香甜。" }
  };

  // 每道菜的视觉配色（桌面桌布色调 + 光晕色调 + 氛围元素）
  const PALETTES = {
    warmSoup: ["#4a2518", "#8c4a27", "#f6c270"],
    spicyRed: ["#471115", "#992121", "#ff8e53"],
    freshGreen: ["#1c3829", "#376e4f", "#c9e895"],
    goldenFry: ["#472d12", "#a8681f", "#ffe082"],
    nightNeon: ["#23193b", "#4e3375", "#ff9e5e"],
    morningSteam: ["#3d3028", "#7a6251", "#fae3b4"]
  };

  const DISHES = [
    // ===== 早餐为主 & 跨时段 =====
    {
      id: "d001", name: "牛肉粉", emoji: "🍜", rarity: "R", score: 89,
      cuisine: "湘黔汤粉", prepTime: "8分钟", price: "¥16",
      meals: ["breakfast", "lunch", "supper"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 90, speed: 94, value: 88 },
      quote: "一勺红油牛骨汤下肚，早起的灵魂瞬间通透。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d002", name: "广式鲜虾肠粉", emoji: "🥟", rarity: "R", score: 88,
      cuisine: "广式早茶", prepTime: "6分钟", price: "¥15",
      meals: ["breakfast", "supper"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 86, speed: 95, value: 90 },
      quote: "米浆滑嫩透亮，淋上甜豉油怎么吃都不腻。",
      palette: PALETTES.morningSteam
    },
    {
      id: "d003", name: "现炸油条配热豆浆", emoji: "🥖", rarity: "N", score: 83,
      cuisine: "中式早点", prepTime: "5分钟", price: "¥8",
      meals: ["breakfast"], tastes: ["fast", "solo"],
      stats: { satisfy: 82, speed: 98, value: 96 },
      quote: "咔嚓一口酥脆泡进热豆浆，是刻在 DNA 里的早晨。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d004", name: "皮蛋瘦肉粥", emoji: "🥣", rarity: "N", score: 85,
      cuisine: "养生粥铺", prepTime: "8分钟", price: "¥14",
      meals: ["breakfast", "dinner", "supper"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 84, speed: 90, value: 91 },
      quote: "米花熬得绵密起胶，胃里妥帖又温暖。",
      palette: PALETTES.morningSteam
    },
    {
      id: "d005", name: "爆汁鲜肉小笼包", emoji: "🥟", rarity: "SR", score: 92,
      cuisine: "江南点心", prepTime: "10分钟", price: "¥18",
      meals: ["breakfast", "lunch"], tastes: ["light", "treat", "solo"],
      stats: { satisfy: 93, speed: 88, value: 87 },
      quote: "轻轻提、慢慢移、先开窗、后喝汤，鲜掉眉毛！",
      palette: PALETTES.morningSteam
    },
    {
      id: "d006", name: "老北京煎饼果子", emoji: "🌯", rarity: "N", score: 86,
      cuisine: "街头早点", prepTime: "5分钟", price: "¥11",
      meals: ["breakfast", "lunch"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 87, speed: 97, value: 94 },
      quote: "双蛋加薄脆抹满辣腐乳酱，边走边啃幸福感爆棚。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d007", name: "热干面配蛋酒", emoji: "🍝", rarity: "R", score: 88,
      cuisine: "汉味早点", prepTime: "6分钟", price: "¥13",
      meals: ["breakfast", "lunch"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 89, speed: 96, value: 93 },
      quote: "芝麻酱挂满每一根碱水面，酸豆角一拌香迷糊了。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d008", name: "早茶虾饺烧卖双拼", emoji: "🍤", rarity: "SR", score: 93,
      cuisine: "广式早茶", prepTime: "15分钟", price: "¥34",
      meals: ["breakfast", "lunch"], tastes: ["light", "treat"],
      stats: { satisfy: 94, speed: 78, value: 80 },
      quote: "一整颗弹牙虾仁藏在水晶皮里，早起也要好好犒劳自己。",
      palette: PALETTES.morningSteam
    },
    {
      id: "d009", name: "牛油果滑蛋贝果", emoji: "🥯", rarity: "R", score: 87,
      cuisine: "轻食烘焙", prepTime: "10分钟", price: "¥26",
      meals: ["breakfast", "lunch"], tastes: ["light", "treat", "solo"],
      stats: { satisfy: 85, speed: 86, value: 78 },
      quote: "麦香韧劲十足，配一杯冰美式立刻开启高能量上午。",
      palette: PALETTES.freshGreen
    },
    {
      id: "d010", name: "牛肉生煎包", emoji: "🥟", rarity: "R", score: 89,
      cuisine: "沪上风味", prepTime: "8分钟", price: "¥16",
      meals: ["breakfast", "lunch", "supper"], tastes: ["fast", "treat", "solo"],
      stats: { satisfy: 91, speed: 90, value: 89 },
      quote: "底壳焦脆金黄、芝麻葱花飘香，咬下去满口牛肉汁。",
      palette: PALETTES.goldenFry
    },

    // ===== 午餐 / 晚餐主力 =====
    {
      id: "d011", name: "黄焖鸡米饭", emoji: "🍗", rarity: "N", score: 88,
      cuisine: "国民快餐", prepTime: "12分钟", price: "¥22",
      meals: ["lunch", "dinner"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 90, speed: 89, value: 92 },
      quote: "浓油赤酱炖透鸡腿肉，汤汁浇米饭能炫两大碗。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d012", name: "广式叉烧烧鹅双拼饭", emoji: "🍖", rarity: "SR", score: 94,
      cuisine: "港式烧腊", prepTime: "10分钟", price: "¥32",
      meals: ["lunch", "dinner"], tastes: ["treat", "fast", "solo"],
      stats: { satisfy: 95, speed: 92, value: 84 },
      quote: "脆皮烧鹅蘸酸梅酱，焦香蜜汁叉烧配芥蓝，满分碳水快乐。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d013", name: "重庆酸辣毛血旺", emoji: "🍲", rarity: "SR", score: 93,
      cuisine: "江湖川菜", prepTime: "20分钟", price: "¥45",
      meals: ["lunch", "dinner", "supper"], tastes: ["spicy", "treat"],
      stats: { satisfy: 96, speed: 74, value: 84 },
      quote: "鸭血毛肚黄喉在红油里翻滚，麻辣鲜香直接唤醒味蕾。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d014", name: "隆江猪脚饭", emoji: "🍛", rarity: "R", score: 91,
      cuisine: "潮汕卤味", prepTime: "8分钟", price: "¥24",
      meals: ["lunch", "dinner"], tastes: ["fast", "treat", "solo"],
      stats: { satisfy: 94, speed: 95, value: 92 },
      quote: "男人的浪漫！软糯胶原肘子配酸菜，一口米饭一口肉。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d015", name: "新疆大盘鸡拌面", emoji: "🍜", rarity: "SR", score: 92,
      cuisine: "西北风味", prepTime: "18分钟", price: "¥34",
      meals: ["lunch", "dinner"], tastes: ["spicy", "treat"],
      stats: { satisfy: 95, speed: 76, value: 88 },
      quote: "绵软土豆吸饱辣汤，宽皮带面裹着汁水吸溜到爽。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d016", name: "酸汤肥牛", emoji: "🥘", rarity: "SR", score: 92,
      cuisine: "黔味热菜", prepTime: "15分钟", price: "¥38",
      meals: ["lunch", "dinner"], tastes: ["spicy", "treat"],
      stats: { satisfy: 93, speed: 82, value: 83 },
      quote: "金汤酸辣开胃，肥牛卷配金针菇一口接一口根本停不下。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d017", name: "日式照烧鸡排饭", emoji: "🍱", rarity: "N", score: 87,
      cuisine: "日式简餐", prepTime: "12分钟", price: "¥26",
      meals: ["lunch", "dinner"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 88, speed: 88, value: 86 },
      quote: "鸡皮微焦裹满甜咸照烧汁，配温泉蛋拌饭超温和。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d018", name: "三文鱼牛油果波奇碗", emoji: "🥗", rarity: "R", score: 89,
      cuisine: "健康轻食", prepTime: "10分钟", price: "¥36",
      meals: ["lunch", "dinner"], tastes: ["light", "solo"],
      stats: { satisfy: 84, speed: 90, value: 78 },
      quote: "鲜嫩三文鱼遇上绵密牛油果，轻盈低脂也能吃出满足感。",
      palette: PALETTES.freshGreen
    },
    {
      id: "d019", name: "川香麻辣烫", emoji: "🍢", rarity: "N", score: 89,
      cuisine: "自选热烫", prepTime: "12分钟", price: "¥24",
      meals: ["lunch", "dinner", "supper"], tastes: ["spicy", "solo"],
      stats: { satisfy: 91, speed: 86, value: 90 },
      quote: "想吃什么全夹进盆里！麻酱和红油双重暴击太快乐了。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d020", name: "清汤牛腩河粉", emoji: "🍲", rarity: "R", score: 90,
      cuisine: "港式粉面", prepTime: "10分钟", price: "¥28",
      meals: ["lunch", "dinner", "supper"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 89, speed: 91, value: 85 },
      quote: "牛骨清汤鲜甜甘醇，柱侯牛腩炖得入口即化。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d021", name: "番茄滑蛋牛肉饭", emoji: "🍛", rarity: "N", score: 88,
      cuisine: "港式茶餐", prepTime: "10分钟", price: "¥27",
      meals: ["lunch", "dinner"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 89, speed: 90, value: 87 },
      quote: "酸甜番茄汁包裹嫩滑炒蛋与牛肉片，大人小孩都无法抗拒。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d022", name: "潮汕鲜切牛肉火锅", emoji: "🍲", rarity: "SSR", score: 97,
      cuisine: "潮汕火锅", prepTime: "35分钟", price: "¥95",
      meals: ["lunch", "dinner", "supper"], tastes: ["light", "treat"],
      stats: { satisfy: 99, speed: 55, value: 76 },
      quote: "吊龙匙仁三起三落 8 秒出锅，蘸沙茶酱鲜嫩到巅峰！",
      palette: PALETTES.warmSoup
    },
    {
      id: "d023", name: "川味九宫格老火锅", emoji: "🌶️", rarity: "SSR", score: 97,
      cuisine: "重庆火锅", prepTime: "35分钟", price: "¥98",
      meals: ["dinner", "supper"], tastes: ["spicy", "treat"],
      stats: { satisfy: 99, speed: 54, value: 78 },
      quote: "牛油红锅滚开那一刻，所有烦恼都随着鸭肠七上八下煮化了。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d024", name: "现烤北京烤鸭卷饼", emoji: "🦆", rarity: "UR", score: 99,
      cuisine: "京味盛宴", prepTime: "30分钟", price: "¥118",
      meals: ["lunch", "dinner"], tastes: ["treat"],
      stats: { satisfy: 100, speed: 60, value: 75 },
      quote: "酥脆鸭皮蘸白糖入口即化，荷叶饼卷葱丝甜面酱封神之作！",
      palette: PALETTES.goldenFry
    },
    {
      id: "d025", name: "韩式部队年糕火锅", emoji: "🥘", rarity: "SR", score: 90,
      cuisine: "韩式料理", prepTime: "20分钟", price: "¥48",
      meals: ["lunch", "dinner", "supper"], tastes: ["spicy", "treat"],
      stats: { satisfy: 92, speed: 76, value: 82 },
      quote: "拉面裹着拉丝芝士和午餐肉，冬天吃一口暖到脚尖。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d026", name: "现磨黑松露意面配牛排", emoji: "🥩", rarity: "UR", score: 98,
      cuisine: "西式正餐", prepTime: "25分钟", price: "¥128",
      meals: ["dinner"], tastes: ["treat"],
      stats: { satisfy: 99, speed: 62, value: 72 },
      quote: "五分熟西冷锁住丰沛肉汁，今天值得仪式感拉满！",
      palette: PALETTES.nightNeon
    },
    {
      id: "d027", name: "兰州手拉牛肉面", emoji: "🍜", rarity: "N", score: 87,
      cuisine: "西北面食", prepTime: "7分钟", price: "¥16",
      meals: ["breakfast", "lunch", "dinner"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 88, speed: 95, value: 94 },
      quote: "一清二白三红四绿五黄，加一份凉拌牛肉直接起飞。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d028", name: "麻辣香锅", emoji: "🥘", rarity: "R", score: 91,
      cuisine: "川渝炒锅", prepTime: "15分钟", price: "¥36",
      meals: ["lunch", "dinner"], tastes: ["spicy", "treat", "solo"],
      stats: { satisfy: 93, speed: 82, value: 84 },
      quote: "干香麻辣锅气十足，莲藕宽粉培根每一口都超级入味。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d029", name: "云南菌菇土鸡米线", emoji: "🍲", rarity: "SR", score: 92,
      cuisine: "滇味汤锅", prepTime: "14分钟", price: "¥32",
      meals: ["lunch", "dinner"], tastes: ["light", "treat", "solo"],
      stats: { satisfy: 93, speed: 84, value: 85 },
      quote: "金黄鲜鸡汤涮入菌菇和爽滑米线，鲜美到连汤底都喝光。",
      palette: PALETTES.freshGreen
    },
    {
      id: "d030", name: "土耳其烤肉卷", emoji: "🌯", rarity: "N", score: 85,
      cuisine: "街头卷饼", prepTime: "6分钟", price: "¥18",
      meals: ["lunch", "dinner", "supper"], tastes: ["fast", "solo"],
      stats: { satisfy: 86, speed: 95, value: 89 },
      quote: "现片旋转烤肉夹进脆生菜和千岛酱，单手干饭利器。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d031", name: "双层安格斯芝士堡", emoji: "🍔", rarity: "SR", score: 91,
      cuisine: "美式汉堡", prepTime: "10分钟", price: "¥38",
      meals: ["lunch", "dinner", "supper"], tastes: ["fast", "treat", "solo"],
      stats: { satisfy: 94, speed: 90, value: 80 },
      quote: "焦化肉饼咬下飙出热汁，配冰可乐和薯条快乐翻倍。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d032", name: "三鲜手工水饺", emoji: "🥟", rarity: "N", score: 87,
      cuisine: "北方主食", prepTime: "12分钟", price: "¥20",
      meals: ["breakfast", "lunch", "dinner", "supper"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 88, speed: 87, value: 91 },
      quote: "皮薄馅大鲜虾韭菜鸡蛋，蘸点香醋蒜泥绝了。",
      palette: PALETTES.morningSteam
    },
    {
      id: "d033", name: "顺德双皮奶配鱼蛋河", emoji: "🍮", rarity: "R", score: 88,
      cuisine: "岭南小吃", prepTime: "10分钟", price: "¥24",
      meals: ["lunch", "supper"], tastes: ["light", "solo"],
      stats: { satisfy: 87, speed: 90, value: 88 },
      quote: "咸鲜爽口之后来一碗浓醇奶皮，温柔收尾。",
      palette: PALETTES.morningSteam
    },
    {
      id: "d034", name: "水煮肉片套餐", emoji: "🌶️", rarity: "R", score: 90,
      cuisine: "经典川菜", prepTime: "14分钟", price: "¥30",
      meals: ["lunch", "dinner"], tastes: ["spicy", "solo"],
      stats: { satisfy: 93, speed: 83, value: 88 },
      quote: "热油激出花椒辣椒的滚烫香气，嫩肉片滑过舌尖太下饭。",
      palette: PALETTES.spicyRed
    },

    // ===== 夜宵重点补强（确保夜宵各口味充足） =====
    {
      id: "d035", name: "炭火烧烤牛油串", emoji: "🍢", rarity: "SSR", score: 95,
      cuisine: "深夜烧烤", prepTime: "18分钟", price: "¥55",
      meals: ["dinner", "supper"], tastes: ["spicy", "treat"],
      stats: { satisfy: 97, speed: 76, value: 80 },
      quote: "炭火滋滋冒油配孜然辣椒面，夜晚的灵魂全在这一串里。",
      palette: PALETTES.nightNeon
    },
    {
      id: "d036", name: "麻辣小龙虾盖饭", emoji: "🦞", rarity: "SSR", score: 96,
      cuisine: "夜宵硬菜", prepTime: "16分钟", price: "¥58",
      meals: ["dinner", "supper"], tastes: ["spicy", "treat", "solo"],
      stats: { satisfy: 98, speed: 80, value: 78 },
      quote: "剥好的整盆虾尾浇进香米饭，不用脏手直接实现龙虾自由！",
      palette: PALETTES.spicyRed
    },
    {
      id: "d037", name: "潮汕砂锅海鲜粥", emoji: "🥣", rarity: "SR", score: 93,
      cuisine: "潮汕夜宵", prepTime: "18分钟", price: "¥42",
      meals: ["dinner", "supper"], tastes: ["light", "treat", "solo"],
      stats: { satisfy: 94, speed: 78, value: 84 },
      quote: "鲜虾螃蟹滚进滚烫砂锅，撒一把冬菜香菜夜里喝超舒服。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d038", name: "深夜鲜虾云吞面", emoji: "🍜", rarity: "R", score: 89,
      cuisine: "广式面档", prepTime: "8分钟", price: "¥22",
      meals: ["breakfast", "dinner", "supper"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 88, speed: 94, value: 89 },
      quote: "大地鱼熬的清汤配弹牙竹升面，深夜加班后的温柔安慰。",
      palette: PALETTES.nightNeon
    },
    {
      id: "d039", name: "铁板炒粉加蛋加肠", emoji: "🍳", rarity: "N", score: 88,
      cuisine: "大排档", prepTime: "7分钟", price: "¥15",
      meals: ["supper", "dinner"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 90, speed: 95, value: 96 },
      quote: "大火猛颠出满满锅气，撒一把葱花小米辣香飘整条街。",
      palette: PALETTES.nightNeon
    },
    {
      id: "d040", name: "日式豚骨叉烧拉面", emoji: "🍜", rarity: "SR", score: 91,
      cuisine: "深夜食堂", prepTime: "12分钟", price: "¥38",
      meals: ["lunch", "dinner", "supper"], tastes: ["light", "treat", "solo"],
      stats: { satisfy: 93, speed: 88, value: 82 },
      quote: "乳白浓汤配溏心蛋和炙烤厚切叉烧，暖心又顶饱。",
      palette: PALETTES.warmSoup
    },
    {
      id: "d041", name: "绝味鸭脖锁骨拼盘", emoji: "🍗", rarity: "R", score: 87,
      cuisine: "卤味夜宵", prepTime: "5分钟", price: "¥28",
      meals: ["supper"], tastes: ["spicy", "fast", "solo"],
      stats: { satisfy: 88, speed: 98, value: 86 },
      quote: "追剧神器！甜辣鲜麻啃到手指都要嘬一遍。",
      palette: PALETTES.spicyRed
    },
    {
      id: "d042", name: "韩式蜂蜜芥末炸鸡", emoji: "🍗", rarity: "SR", score: 92,
      cuisine: "韩式夜宵", prepTime: "15分钟", price: "¥45",
      meals: ["dinner", "supper"], tastes: ["treat", "solo"],
      stats: { satisfy: 95, speed: 82, value: 82 },
      quote: "酥脆外皮咔嚓作响，配上冰啤酒或气泡水直接升天。",
      palette: PALETTES.goldenFry
    },
    {
      id: "d043", name: "便利店关东煮套餐", emoji: "🍢", rarity: "N", score: 83,
      cuisine: "便利夜宵", prepTime: "3分钟", price: "¥16",
      meals: ["breakfast", "supper"], tastes: ["light", "fast", "solo"],
      stats: { satisfy: 81, speed: 99, value: 88 },
      quote: "白萝卜吸满昆布柴鱼高汤，加一根魔芋丝和甜玉米暖洋洋。",
      palette: PALETTES.nightNeon
    },
    {
      id: "d044", name: "日料三文鱼鹅肝握寿司", emoji: "🍣", rarity: "UR", score: 98,
      cuisine: "日式料理", prepTime: "18分钟", price: "¥110",
      meals: ["lunch", "dinner", "supper"], tastes: ["light", "treat"],
      stats: { satisfy: 98, speed: 78, value: 74 },
      quote: "炙烤鹅肝配鱼籽在舌尖化开，今日欧气全开，吃顿好的！",
      palette: PALETTES.nightNeon
    }
  ];

  /**
   * 推断菜品插画主题类型
   */
  function detectMotif(dish) {
    const em = dish.emoji || "";
    const name = dish.name || "";
    if (/火锅|毛血旺|酸汤|香锅|麻辣烫|砂锅/.test(name) || em === "🍲" || em === "🥘") {
      return name.includes("粥") ? "porridge" : (name.includes("米线") || name.includes("河粉") ? "noodle" : "hotpot");
    }
    if (/饺|包|肠粉|烧卖|虾饺/.test(name) || em === "🥟") return "dumpling";
    if (/油条|豆浆/.test(name) || em === "🥖") return "youtiao";
    if (/煎饼|烤肉卷|卷饼/.test(name) || em === "🌯") return "pancake";
    if (/面|粉|米线|河粉/.test(name) || em === "🍜" || em === "🍝") return "noodle";
    if (/串|烤|鸭|炸鸡|鸭脖|关东煮/.test(name) || em === "🍢" || em === "🍗" || em === "🦆" || em === "🦞") return "skewer";
    if (/汉堡|贝果/.test(name) || em === "🍔" || em === "🥯") return "wrap";
    if (/寿司/.test(name) || em === "🍣") return "sushi";
    if (/沙拉|波奇/.test(name) || em === "🥗") return "salad";
    if (/粥|双皮奶/.test(name) || em === "🥣" || em === "🍮") return "porridge";
    return "rice";
  }

  function drawSteam(ctx, cx, topY, count = 3) {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 250, 236, 0.36)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * 26;
      const sx = cx + offset;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.bezierCurveTo(sx - 9, topY - 16, sx + 9, topY - 30, sx, topY - 44);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * 为每道菜在卡片肖像 Canvas 上绘制专属无水印矢量美食插画
   * 采用等比缩放坐标系（s = h / 200），保证在不同分辨率下圆/椭圆绝对不拉伸变形
   * @param {HTMLCanvasElement} canvas
   * @param {object} dish
   */
  function drawDishPortrait(canvas, dish) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const [bgDark, bgMid, glow] = dish.palette || PALETTES.warmSoup;
    const isSpicy = (dish.tastes || []).includes("spicy");
    const motif = detectMotif(dish);

    ctx.clearRect(0, 0, w, h);

    // 背景渐变与桌台光线
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, bgDark);
    grad.addColorStop(0.68, bgMid);
    grad.addColorStop(1, "#201713");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 聚光灯晕
    const rad = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.45, w * 0.56);
    rad.addColorStop(0, glow + "72");
    rad.addColorStop(0.55, glow + "24");
    rad.addColorStop(1, "transparent");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // 像素风细点背景装饰
    ctx.fillStyle = "rgba(255, 248, 225, 0.15)";
    const seed = (dish.id || "x").split("").reduce((acc, c) => acc + c.charCodeAt(0), 0);
    for (let i = 0; i < 18; i++) {
      const px = ((seed * (i + 3) * 37) % (w - 24)) + 12;
      const py = ((seed * (i + 7) * 23) % (h * 0.58)) + 10;
      const size = (i % 3) + 2;
      ctx.fillRect(px, py, size, size);
    }

    // 桌面台面横条
    ctx.fillStyle = "rgba(25, 16, 12, 0.48)";
    ctx.fillRect(0, h * 0.75, w, h * 0.25);
    ctx.fillStyle = "rgba(255, 226, 170, 0.24)";
    ctx.fillRect(0, h * 0.75, w, 2);

    // 统一比例坐标系：以画布中心偏下为原点，按 h/200 等比放大食物主体
    const s = h / 200;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.59);
    ctx.scale(s, s);

    // 桌垫阴影
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(0, 44, 104, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    if (motif === "noodle" || motif === "porridge") {
      // 瓷碗主体
      ctx.fillStyle = motif === "porridge" ? "#ede3d2" : "#fbf6ea";
      ctx.beginPath();
      ctx.ellipse(0, 8, 92, 46, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#8a5a1c";
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // 碗口与汤面
      ctx.fillStyle = "#fffaf0";
      ctx.beginPath();
      ctx.ellipse(0, 2, 92, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#cbb99b";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = motif === "porridge" ? "#f3ebd9" : (isSpicy ? "#c83e25" : "#dca34d");
      ctx.beginPath();
      ctx.ellipse(0, 4, 80, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      if (motif === "noodle") {
        ctx.strokeStyle = "#f7e2a8";
        ctx.lineWidth = 3.2;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.arc(i * 11, 5, 28, 0.25, Math.PI - 0.25);
          ctx.stroke();
        }
        // 半颗溏心蛋
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.ellipse(32, -2, 18, 10, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f49c24";
        ctx.beginPath();
        ctx.ellipse(32, -2, 9, 5.5, -0.25, 0, Math.PI * 2);
        ctx.fill();
        // 肉片
        ctx.fillStyle = "#8d4925";
        ctx.beginPath();
        ctx.ellipse(-28, 1, 22, 10, 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#d96b43";
        ctx.beginPath();
        ctx.arc(-18, 3, 5.5, 0, Math.PI * 2);
        ctx.arc(22, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 葱花绿点
      ctx.fillStyle = "#4caf50";
      [[-24, 2], [6, -6], [28, 8], [-8, 12]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // 筷子
      ctx.strokeStyle = "#6e4219";
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(8, -12);
      ctx.lineTo(106, -34);
      ctx.moveTo(16, -5);
      ctx.lineTo(110, -24);
      ctx.stroke();

      drawSteam(ctx, 0, -28, 3);
    } else if (motif === "hotpot") {
      // 铜锅双耳
      ctx.strokeStyle = "#d9a94e";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(-96, 8, 12, 0.5 * Math.PI, 1.5 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(96, 8, 12, -0.5 * Math.PI, 0.5 * Math.PI);
      ctx.stroke();

      // 锅身
      ctx.fillStyle = "#4d3930";
      ctx.beginPath();
      ctx.ellipse(0, 8, 96, 44, 0, 0, Math.PI);
      ctx.fill();

      ctx.fillStyle = "#e6be6c";
      ctx.beginPath();
      ctx.ellipse(0, 0, 96, 25, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSpicy ? "#b7241c" : "#eab854";
      ctx.beginPath();
      ctx.ellipse(0, 2, 82, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      [[-36, 0, "#d9534f"], [20, -6, "#f7dc86"], [-8, 10, "#8f4b2a"], [42, 6, "#5cb85c"]].forEach(([dx, dy, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(dx, dy, 8.5, 0, Math.PI * 2);
        ctx.fill();
      });
      drawSteam(ctx, 0, -30, 4);
    } else if (motif === "dumpling") {
      // 竹蒸笼圆盘
      ctx.fillStyle = "#cfa463";
      ctx.beginPath();
      ctx.ellipse(0, 14, 102, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2e5cb";
      ctx.beginPath();
      ctx.ellipse(0, 10, 88, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      [[-34, 14], [34, 14], [0, -4]].forEach(([dx, dy]) => {
        ctx.fillStyle = "#fffaf0";
        ctx.strokeStyle = "#d9c7a6";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 28, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e0cca8";
        ctx.beginPath();
        ctx.arc(dx, dy - 4, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      drawSteam(ctx, 0, -28, 3);
    } else if (motif === "youtiao") {
      // 豆浆碗 + 金黄油条盘
      ctx.fillStyle = "#fff8eb";
      ctx.beginPath();
      ctx.ellipse(-44, 12, 46, 26, 0, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(-44, 6, 46, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f5ebd4";
      ctx.beginPath();
      ctx.ellipse(-44, 7, 39, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // 长盘与双根酥脆油条
      ctx.fillStyle = "#fbf6ea";
      ctx.beginPath();
      ctx.ellipse(42, 20, 62, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      [-10, 8].forEach((rot, idx) => {
        ctx.save();
        ctx.translate(42, 12 + idx * 7);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.fillStyle = "#d98d2b";
        ctx.strokeStyle = "#9c5c12";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-48, -8, 96, 15, 7.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      drawSteam(ctx, -44, -14, 2);
    } else if (motif === "pancake") {
      // 盘子 + 金黄煎饼果子/烤肉卷
      ctx.fillStyle = "#fbf6ea";
      ctx.beginPath();
      ctx.ellipse(0, 18, 100, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d5c4a4";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.rotate(-0.08);
      ctx.fillStyle = "#e6b45c";
      ctx.strokeStyle = "#a36e22";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-72, -14, 144, 42, 16);
      ctx.fill();
      ctx.stroke();
      // 露出的生菜与脆饼内馅
      ctx.fillStyle = "#5cb85c";
      ctx.beginPath();
      ctx.arc(-68, 4, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c94c2e";
      ctx.beginPath();
      ctx.arc(-66, 10, 10, 0, Math.PI * 2);
      ctx.fill();
      // 黑芝麻点缀
      ctx.fillStyle = "#2c221e";
      [[-24, -2], [0, 8], [26, -4], [42, 10]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } else if (motif === "skewer") {
      // 木质烤盘
      ctx.fillStyle = "#7a4e2a";
      ctx.beginPath();
      ctx.roundRect(-100, -16, 200, 62, 14);
      ctx.fill();
      ctx.strokeStyle = "#b57d47";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      [-18, 0, 18].forEach((dy, idx) => {
        ctx.strokeStyle = "#e7d2aa";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-82, 15 + dy);
        ctx.lineTo(82, 15 + dy);
        ctx.stroke();

        for (let k = -2; k <= 1; k++) {
          ctx.fillStyle = (k + idx) % 2 === 0 ? "#b84325" : "#d9822b";
          ctx.beginPath();
          ctx.roundRect(k * 32 + 4, 15 + dy - 7, 24, 14, 5);
          ctx.fill();
        }
      });
      drawSteam(ctx, 0, -24, 3);
    } else if (motif === "wrap") {
      // 暖白餐盘 + 厚实汉堡/贝果
      ctx.fillStyle = "#fbf6ea";
      ctx.beginPath();
      ctx.ellipse(0, 22, 96, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d9923b";
      ctx.beginPath();
      ctx.ellipse(0, 18, 60, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5b321d";
      ctx.beginPath();
      ctx.roundRect(-60, 0, 120, 16, 8);
      ctx.fill();
      ctx.fillStyle = "#f7c839";
      ctx.fillRect(-58, -4, 116, 7);
      ctx.fillStyle = "#5cb85c";
      ctx.fillRect(-62, -10, 124, 8);
      ctx.fillStyle = "#e8a54b";
      ctx.beginPath();
      ctx.ellipse(0, -10, 60, 24, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#fff8dc";
      [[-24, -24], [0, -28], [22, -22]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (motif === "sushi") {
      // 黑岩寿司板
      ctx.fillStyle = "#26232b";
      ctx.beginPath();
      ctx.roundRect(-96, -14, 192, 56, 12);
      ctx.fill();
      ctx.strokeStyle = "#50495a";
      ctx.lineWidth = 2.4;
      ctx.stroke();
      [-44, 32].forEach((dx, idx) => {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(dx - 24, 12, 60, 24, 9);
        ctx.fill();
        ctx.fillStyle = idx === 0 ? "#ff7b47" : "#c78548";
        ctx.beginPath();
        ctx.roundRect(dx - 27, -2, 66, 22, 10);
        ctx.fill();
      });
    } else {
      // 盖饭 / 沙拉碗（rice / salad）：深色陶碗高对比衬托米饭与浇头
      // 编织餐垫
      ctx.fillStyle = "rgba(218, 178, 118, 0.16)";
      ctx.beginPath();
      ctx.roundRect(-124, 2, 248, 52, 12);
      ctx.fill();

      // 深色陶碗碗身
      ctx.fillStyle = motif === "salad" ? "#2e463a" : "#3a2923";
      ctx.beginPath();
      ctx.ellipse(0, 12, 98, 44, 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = "#8a5a1c";
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // 碗口内壁
      ctx.fillStyle = motif === "salad" ? "#466857" : "#5a4036";
      ctx.beginPath();
      ctx.ellipse(0, 4, 98, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#d9b46a";
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // 饱满米饭 / 鲜脆生菜堆
      ctx.fillStyle = motif === "salad" ? "#6ec067" : "#fffcf5";
      ctx.beginPath();
      ctx.ellipse(0, 2, 82, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = motif === "salad" ? "#4b8e45" : "#e3d6be";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 招牌浇头（酱汁肉块 / 红烧浇头 + 金黄滑蛋）
      ctx.fillStyle = motif === "salad" ? "#f48c6f" : "#b84b24";
      ctx.beginPath();
      ctx.ellipse(-26, 0, 38, 15, -0.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f7be38";
      ctx.beginPath();
      ctx.ellipse(24, -1, 28, 13, 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe58f";
      ctx.beginPath();
      ctx.ellipse(20, -4, 15, 7, 0.15, 0, Math.PI * 2);
      ctx.fill();

      // 翠绿时蔬与黑芝麻
      ctx.fillStyle = "#4ca853";
      ctx.beginPath();
      ctx.arc(-8, 13, 9, 0, Math.PI * 2);
      ctx.arc(8, 14, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#2b1f1a";
      [[-4, -8], [6, -6], [-14, -3]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });

      // 筷子斜搭碗沿
      ctx.strokeStyle = "#7b4c20";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(24, -10);
      ctx.lineTo(114, -30);
      ctx.moveTo(30, -3);
      ctx.lineTo(118, -20);
      ctx.stroke();

      if (motif !== "salad") drawSteam(ctx, 0, -24, 3);
    }

    ctx.restore();
  }

  return {
    MEALS,
    TASTES,
    CUSTOM_EMOJIS,
    RARITY_ORDER,
    TAG_DESCRIPTIONS,
    DISHES,
    PALETTES,
    drawDishPortrait
  };
})();
