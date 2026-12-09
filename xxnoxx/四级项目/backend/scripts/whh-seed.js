/**
 * 姓名：王欢欢 | 学号：24002120413 |
 * 时间：2026-12-04 | 大模型：DeepSeek-V4.1-Flash
 *
 * whh_ 业务表测试数据初始化（幂等：已有数据则跳过）
 * 运行：node scripts/whh-seed.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { initDb, query } = require('../db');

const whhCategories = [
  { name: '恋爱', icon: '💖', sort: 1 },
  { name: '热血', icon: '🔥', sort: 2 },
  { name: '玄幻', icon: '⚔️', sort: 3 },
  { name: '都市', icon: '🏙️', sort: 4 },
  { name: '校园', icon: '🎒', sort: 5 },
  { name: '悬疑', icon: '🔮', sort: 6 },
  { name: '古风', icon: '🎋', sort: 7 },
  { name: '耽美', icon: '🌈', sort: 8 }
];

const whhUsers = [
  { username: 'admin', password: 'scrypt$20496049a82b7843d9852885ca0c1d34$322fe4b2df18904ec10444338ac707c6d0a08cb88c1603d99382eb4037e040f9779b59d1c7f0a3d3345ef448cb5e5db9db60e3326961655a20bdb1a56c407ae7', nickname: '管理员', role: 'admin', avatar: './images/1.lp翅膀.jpg' },
  { username: 'wanghuanhuan', password: 'scrypt$9750ee5652615daebdccadb3223201c1$d9040e2d14b6ac7f1775f9346562817f5ddbb495df446477c22db2a6bb2e5eddd5fd3e213b71b7e2dc03828cd01be2ccdf7a7bfebe55ef278422d8426d5b3a57', nickname: '王欢欢', role: 'user', avatar: './images/4.lp生日.jpg' },
  { username: 'comic_fan', password: 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', nickname: '追更小能手', role: 'user', avatar: './images/2.欲言难止.jpg' },
  { username: 'rain_day', password: 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', nickname: '雨天不打伞', role: 'user', avatar: './images/5.暗河长明.jpg' },
  { username: 'moon_light', password: 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', nickname: '月光收藏家', role: 'user', avatar: './images/10.一屋暗灯.jpg' },
  { username: 'sugar_lang', password: 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', nickname: '糖郎别跑', role: 'user', avatar: './images/8.lp扛肩抱.jpg' },
  { username: 'night_reader', password: 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', nickname: '熬夜看漫画', role: 'user', avatar: './images/11.囚于永夜.jpg' },
  { username: 'wind_bell', password: 'scrypt$18815a9c626f0dfe8da4247713fd42d9$4478bd4f30928011cf90064dcb3ee105d77c929d1aef98c63aa9c4b9e44d16a7b13147124a362a131a780a4248131065003e1f92d18b55bd85de279d9e5248ea', nickname: '风铃与海', role: 'user', avatar: './images/6.雷子蓝单.jpg' }
];

const whhComics = [
  { title: '没有你是漫长雨季', author: '田雷', cover: './images/9.lp红床双人.jpg', category: '恋爱', tags: 'KK独家 / 恋爱 / 职场', views: 52000000, likes: 9190000, isRecommend: 1, status: 'completed', description: '关于我在无锡遇到了我的爱人，一场跨越四季的漫长雨季，从相遇到相守，记录两个人最真实的日常。' },
  { title: '溺爱', author: '郑朋', cover: './images/12.lp雪地.jpg', category: '玄幻', tags: '玄幻 / 异人 / 治愈', views: 48000000, likes: 8600000, isRecommend: 1, status: 'ongoing', description: '雪地尽头的那盏灯，照亮的不是归途，而是被溺爱包裹的异人世界。' },
  { title: '囚于永夜', author: '甜玉米', cover: './images/11.囚于永夜.jpg', category: '恋爱', tags: '恋爱 / 日常 / 救赎', views: 42000000, likes: 7800000, isRecommend: 1, status: 'ongoing', description: '永远太飘渺了，在一起一辈子吧。被困在永夜里的两个人，互相成为彼此的光。' },
  { title: '一屋暗灯', author: '米总', cover: './images/10.一屋暗灯.jpg', category: '都市', tags: '科幻 / 末日 / 群像', views: 39000000, likes: 6900000, isRecommend: 1, status: 'completed', description: '他承诺给你的，我来做。一屋暗灯之下，是末日里最后的人间烟火。' },
  { title: '欲言难止', author: '林一', cover: './images/2.欲言难止.jpg', category: '热血', tags: '热血 / 神话 / 成长', views: 36000000, likes: 6400000, isRecommend: 1, status: 'ongoing', description: '17 朵洋桔梗，送给最爱的 17 号。那些没能说出口的话，都藏在每一次并肩作战里。' },
  { title: '放学等我', author: '陈景深', cover: './images/3.放学等我.jpg', category: '校园', tags: '校园 / 青春 / 暗恋', views: 33000000, likes: 6100000, isRecommend: 1, status: 'ongoing', description: '陈景深，喜欢山还是喜欢海？放学后的校门口，总有人愿意多等五分钟。' },
  { title: '暗河长明', author: '阿川', cover: './images/5.暗河长明.jpg', category: '都市', tags: '都市 / 悬疑 / 群像', views: 30000000, likes: 5600000, isRecommend: 0, status: 'completed', description: '“以后可以一起去吃牛肉拉面吗？”暗河之下，长明不熄。' },
  { title: '恶霸罩着你', author: '小北', cover: './images/7.lp拦腰抱.jpg', category: '热血', tags: '热血 / 战斗 / 校园', views: 27000000, likes: 5100000, isRecommend: 0, status: 'ongoing', description: '被恶霸罩着是一种什么体验？从被保护到并肩作战，热血青春不退场。' },
  { title: '糖郎别跑', author: '糖糖', cover: './images/8.lp扛肩抱.jpg', category: '都市', tags: '都市 / 妖怪 / 轻喜剧', views: 24000000, likes: 4700000, isRecommend: 0, status: 'ongoing', description: '妖怪也会心动，糖郎别跑，这次换我追你。' },
  { title: '蛇佬', author: '蓝单', cover: './images/6.雷子蓝单.jpg', category: '悬疑', tags: '灵幻 / 少年 / 悬疑', views: 21000000, likes: 4200000, isRecommend: 0, status: 'ongoing', description: '蛇佬出没的夜晚，城市的另一面正在苏醒。' },
  { title: '逆爱', author: '翅膀', cover: './images/1.lp翅膀.jpg', category: '耽美', tags: '耽美 / 救赎 / 都市', views: 18000000, likes: 3800000, isRecommend: 0, status: 'completed', description: '谁都可以生我的气，就你不行。逆着人潮去爱一个人，需要多大勇气。' },
  { title: '栩愿一只渝', author: '徐徐', cover: './images/4.lp生日.jpg', category: '古风', tags: '古风 / 奇幻 / 冒险', views: 15000000, likes: 3300000, isRecommend: 0, status: 'ongoing', description: '栩愿一只渝，山海皆可平。古风奇幻冒险，从一枚旧玉佩开始。' }
];

const whhComments = [
  { comic: '没有你是漫长雨季', user: 'wanghuanhuan', content: '雨季那段分镜太美了，看完立刻二刷。', rating: 10, dayAgo: 0 },
  { comic: '没有你是漫长雨季', user: 'rain_day', content: '职场线写得很真实，感情线也不拖沓。', rating: 9, dayAgo: 1 },
  { comic: '溺爱', user: 'moon_light', content: '雪地场景配色绝了，每一帧都能当壁纸。', rating: 10, dayAgo: 1 },
  { comic: '囚于永夜', user: 'night_reader', content: '永夜的设定很带感，希望更新快一点。', rating: 9, dayAgo: 2 },
  { comic: '一屋暗灯', user: 'comic_fan', content: '末日群像写得很稳，配角也都有血有肉。', rating: 10, dayAgo: 2 },
  { comic: '欲言难止', user: 'sugar_lang', content: '打斗分镜流畅，17 号那段看哭了。', rating: 10, dayAgo: 3 },
  { comic: '放学等我', user: 'wind_bell', content: '校园暗恋的细节太戳我了，青春感拉满。', rating: 9, dayAgo: 3 },
  { comic: '暗河长明', user: 'wanghuanhuan', content: '悬疑线收得很漂亮，结尾有被惊到。', rating: 9, dayAgo: 4 },
  { comic: '恶霸罩着你', user: 'comic_fan', content: '热血又好笑，下饭漫画首选。', rating: 8, dayAgo: 4 },
  { comic: '糖郎别跑', user: 'rain_day', content: '轻喜剧节奏很舒服，妖怪设定可爱。', rating: 8, dayAgo: 5 },
  { comic: '蛇佬', user: 'night_reader', content: '氛围感很强，晚上看有点上头。', rating: 9, dayAgo: 5 },
  { comic: '逆爱', user: 'moon_light', content: '逆着人潮去爱的勇气，值得满分。', rating: 10, dayAgo: 6 }
];

const whhQuickEntries = [
  { label: '分类', image: './images/1.lp翅膀.jpg', link: './2.category.html', sort: 1 },
  { label: '排行', image: './images/3.放学等我.jpg', link: './3.rank.html', sort: 2 },
  { label: '完结', image: './images/5.暗河长明.jpg', link: './2.category.html', sort: 3 },
  { label: '新番', image: './images/2.欲言难止.jpg', link: './2.category.html', sort: 4 },
  { label: '我的', image: './images/10.一屋暗灯.jpg', link: './4.mine.html', sort: 5 },
  { label: '福利', image: './images/4.lp生日.jpg', link: './4.mine.html', sort: 6 }
];

const whhSiteImages = [
  { key: 'banner_1', label: '首页轮播图 1', image: './images/1.lp翅膀.jpg', sort: 1 },
  { key: 'banner_2', label: '首页轮播图 2', image: './images/2.欲言难止.jpg', sort: 2 },
  { key: 'banner_3', label: '首页轮播图 3', image: './images/5.暗河长明.jpg', sort: 3 },
  { key: 'mine_avatar', label: '我的页头像', image: './images/1.lp翅膀.jpg', sort: 21 },
  { key: 'mine_vip', label: '我的页会员卡图', image: './images/3.放学等我.jpg', sort: 22 },
  { key: 'mine_gift_1', label: '福利中心图 1', image: './images/5.暗河长明.jpg', sort: 23 },
  { key: 'mine_gift_2', label: '福利中心图 2', image: './images/2.欲言难止.jpg', sort: 24 },
  { key: 'mine_coupon_1', label: '我的卡券图 1', image: './images/10.一屋暗灯.jpg', sort: 25 },
  { key: 'mine_coupon_2', label: '我的卡券图 2', image: './images/11.囚于永夜.jpg', sort: 26 },
  { key: 'read_banner', label: '阅读页顶部大图', image: './images/9.lp红床双人.jpg', sort: 31 },
  { key: 'read_chapter_1', label: '阅读页章节图 1', image: './images/7.lp拦腰抱.jpg', sort: 32 },
  { key: 'read_chapter_2', label: '阅读页章节图 2', image: './images/8.lp扛肩抱.jpg', sort: 33 }
];

async function whhSeed() {
  await initDb();

  // 分类
  const whhCategoryCount = await query('SELECT COUNT(*) AS total FROM whh_category');
  if (!Number(whhCategoryCount[0].total)) {
    for (const item of whhCategories) {
      await query('INSERT INTO whh_category (name, icon, sort) VALUES (?, ?, ?)', [item.name, item.icon, item.sort]);
    }
    console.log(`[whh-seed] 分类已插入 ${whhCategories.length} 条`);
  }

  // 用户
  const whhUserCount = await query('SELECT COUNT(*) AS total FROM whh_user');
  if (!Number(whhUserCount[0].total)) {
    for (const item of whhUsers) {
      await query(
        'INSERT INTO whh_user (username, password, nickname, avatar, role) VALUES (?, ?, ?, ?, ?)',
        [item.username, item.password, item.nickname, item.avatar, item.role]
      );
    }
    console.log(`[whh-seed] 用户已插入 ${whhUsers.length} 条`);
  }

  // 漫画
  const whhComicCount = await query('SELECT COUNT(*) AS total FROM whh_comic');
  if (!Number(whhComicCount[0].total)) {
    const whhCategoryRows = await query('SELECT id, name FROM whh_category');
    const whhCategoryMap = {};
    whhCategoryRows.forEach(item => { whhCategoryMap[item.name] = item.id; });
    for (const item of whhComics) {
      await query(
        `INSERT INTO whh_comic
         (title, author, cover, category_id, tags, description, status, views, likes, is_recommend)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [item.title, item.author, item.cover, whhCategoryMap[item.category], item.tags,
          item.description, item.status, item.views, item.likes, item.isRecommend]
      );
    }
    console.log(`[whh-seed] 漫画已插入 ${whhComics.length} 条`);
  }

  // 章节：每部漫画各 2 章，封面沿用该漫画封面
  const whhChapterCount = await query('SELECT COUNT(*) AS total FROM whh_chapter');
  if (!Number(whhChapterCount[0].total)) {
    const whhChapterTitles = ['第1话 开端', '第2话 相遇'];
    const whhChapterComics = await query('SELECT id, cover FROM whh_comic ORDER BY id ASC');
    let whhChapterInserted = 0;
    for (const item of whhChapterComics) {
      for (let i = 0; i < whhChapterTitles.length; i++) {
        await query(
          'INSERT INTO whh_chapter (comic_id, chapter_no, title, cover) VALUES (?, ?, ?, ?)',
          [item.id, i + 1, whhChapterTitles[i], item.cover]
        );
        whhChapterInserted++;
      }
    }
    console.log(`[whh-seed] 章节已插入 ${whhChapterInserted} 条`);
  }

  // 评论
  const whhCommentCount = await query('SELECT COUNT(*) AS total FROM whh_comment');
  if (!Number(whhCommentCount[0].total)) {
    const whhComicRows = await query('SELECT id, title FROM whh_comic');
    const whhComicMap = {};
    whhComicRows.forEach(item => { whhComicMap[item.title] = item.id; });
    const whhUserRows = await query('SELECT id, username, nickname FROM whh_user');
    const whhUserMap = {};
    whhUserRows.forEach(item => { whhUserMap[item.username] = item; });
    for (const item of whhComments) {
      const whhUser = whhUserMap[item.user] || {};
      await query(
        `INSERT INTO whh_comment (comic_id, user_id, username, content, rating, created_at)
         VALUES (?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))`,
        [whhComicMap[item.comic], whhUser.id || null, whhUser.nickname || item.user,
          item.content, item.rating, item.dayAgo]
      );
    }
    console.log(`[whh-seed] 评论已插入 ${whhComments.length} 条`);
  }

  // 首页快捷入口
  const whhQuickCount = await query('SELECT COUNT(*) AS total FROM whh_quick_entry');
  if (!Number(whhQuickCount[0].total)) {
    for (const item of whhQuickEntries) {
      await query(
        'INSERT INTO whh_quick_entry (label, image, link, sort) VALUES (?, ?, ?, ?)',
        [item.label, item.image, item.link, item.sort]
      );
    }
    console.log(`[whh-seed] 首页入口已插入 ${whhQuickEntries.length} 条`);
  }

  // 站点图片位置
  const whhSiteCount = await query('SELECT COUNT(*) AS total FROM whh_site_image');
  if (!Number(whhSiteCount[0].total)) {
    for (const item of whhSiteImages) {
      await query(
        'INSERT INTO whh_site_image (img_key, label, image, sort) VALUES (?, ?, ?, ?)',
        [item.key, item.label, item.image, item.sort]
      );
    }
    console.log(`[whh-seed] 站点图片已插入 ${whhSiteImages.length} 条`);
  }

  const whhSummary = await query(
    `SELECT (SELECT COUNT(*) FROM whh_user) AS users,
            (SELECT COUNT(*) FROM whh_category) AS categories,
            (SELECT COUNT(*) FROM whh_comic) AS comics,
            (SELECT COUNT(*) FROM whh_comment) AS comments`
  );
  console.log('[whh-seed] 当前数据量：', JSON.stringify(whhSummary[0]));
  process.exit(0);
}

whhSeed().catch(err => {
  console.error('[whh-seed] 初始化失败：', err.message);
  process.exit(1);
});
