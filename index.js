try {
  require('dotenv').config();
} catch (_) {
  // dotenv is optional when env vars are injected by GitHub Actions
}

const Mustache = require('mustache');
const fetch = globalThis.fetch || require('node-fetch');
const fs = require('fs');
const path = require('path');

const USERNAME = 'adhikareeprayush';
const MUSTACHE_MAIN_PATH = path.join(__dirname, 'main.mustache');
const README_PATH = path.join(__dirname, 'README.md');
const BENTO_DARK_PATH = path.join(__dirname, 'assets', 'linear-bento-dark.svg');
const BENTO_LIGHT_PATH = path.join(__dirname, 'assets', 'linear-bento-light.svg');

const DATA = {
  refresh_date: new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    timeZoneName: 'short',
    timeZone: 'Asia/Kathmandu',
  }),
  devto_count: 6,
  hourly_activity: null,
};

function sanitizeCell(value, fallback = '') {
  const text = value == null ? fallback : String(value);
  return text.replace(/[\r\n]+/g, ' ').replace(/\|/g, '&#124;').trim() || fallback;
}

function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mapWmoCode(code) {
  if (code === 0) return 'Clear';
  if (code === 1 || code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

function getGitHubHeaders() {
  const headers = { 'User-Agent': `${USERNAME}-readme-sync` };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function setGitHubRepositories() {
  try {
    const response = await fetch(
      `https://api.github.com/users/${USERNAME}/repos?sort=updated&type=owner&per_page=100`,
      { headers: getGitHubHeaders() }
    );
    const repos = await response.json();

    if (response.ok && Array.isArray(repos)) {
      const ownRepos = repos
        .filter(repo => !repo.fork && repo.name.toLowerCase() !== USERNAME.toLowerCase())
        .sort((a, b) => {
          if (b.stargazers_count !== a.stargazers_count) {
            return b.stargazers_count - a.stargazers_count;
          }
          return new Date(b.updated_at) - new Date(a.updated_at);
        })
        .slice(0, 3);

      if (ownRepos.length > 0) {
        DATA.github_repositories = ownRepos.map(repo => ({
          name: sanitizeCell(repo.name),
          description: sanitizeCell(repo.description, 'Open-source repository on GitHub'),
          url: repo.html_url,
          full_name: repo.full_name,
          stars: repo.stargazers_count,
          forks: repo.forks_count,
          language: sanitizeCell(repo.language, 'Code'),
        }));
        console.log(`Fetched ${DATA.github_repositories.length} GitHub repositories`);
        return;
      }
    }
    throw new Error(`GitHub API Error: ${repos.message || response.status}`);
  } catch (error) {
    console.log('Falling back to default repositories:', error.message);
    DATA.github_repositories = [
      {
        name: 'Portfolio-Website-Template',
        description: 'Open-source portfolio website template',
        url: `https://github.com/${USERNAME}/Portfolio-Website-Template`,
        full_name: `${USERNAME}/Portfolio-Website-Template`,
        stars: 0,
        forks: 0,
        language: 'Code',
      },
      {
        name: 'Git-Essentials',
        description: 'Essential Git commands and workflow guide',
        url: `https://github.com/${USERNAME}/Git-Essentials`,
        full_name: `${USERNAME}/Git-Essentials`,
        stars: 0,
        forks: 0,
        language: 'Code',
      },
      {
        name: 'TheBookDB-API',
        description: 'Book database API repository',
        url: `https://github.com/${USERNAME}/TheBookDB-API`,
        full_name: `${USERNAME}/TheBookDB-API`,
        stars: 0,
        forks: 0,
        language: 'Code',
      },
    ];
  }
}

async function setDevToPosts() {
  try {
    const response = await fetch(`https://dev.to/api/articles?username=${USERNAME}&per_page=6`);
    const posts = await response.json();

    if (response.ok && Array.isArray(posts) && posts.length > 0) {
      DATA.devto_posts = posts.map((post, idx) => ({
        index: String(idx + 1).padStart(2, '0'),
        title: sanitizeCell(post.title, 'Untitled article'),
        description: sanitizeCell(post.description, 'Read on Dev.to'),
        url: post.url,
        published_at: new Date(post.published_at).toLocaleDateString('en-GB'),
        positive_reactions_count: post.positive_reactions_count,
        reading_time_minutes: post.reading_time_minutes,
      }));
      DATA.devto_count = posts.length;
      console.log(`Fetched ${DATA.devto_posts.length} Dev.to posts`);
      return;
    }
    throw new Error(`Dev.to API returned HTTP ${response.status}`);
  } catch (error) {
    console.log('Falling back to default Dev.to posts:', error.message);
    DATA.devto_posts = [
      {
        index: '01',
        title: 'Your First Hackathon: How to Survive 24 to 36 Hours of Chaos (and Actually Enjoy It)',
        description:
          "Nervous about your first hackathon? Here's how to pick a team, scope an idea you can actually finish, survive the sleepless hours, and present with confidence.",
        url: 'https://dev.to/adhikareeprayush/your-first-hackathon-how-to-survive-24-to-36-hours-of-chaos-and-actually-enjoy-it-55cj',
      },
      {
        index: '02',
        title: 'How to Land Your First Freelance Client as a Student (With No Experience)',
        description:
          "No clients, no reviews, no experience? Here's a practical, honest guide for student developers to find, pitch, price, and deliver their first freelance project.",
        url: 'https://dev.to/adhikareeprayush/how-to-land-your-first-freelance-client-as-a-student-with-no-experience-4a49',
      },
      {
        index: '03',
        title: 'Your Resume Is Getting Rejected by a Robot Before a Human Ever Sees It',
        description:
          "Applied to 100 jobs and heard nothing back? Your resume might be failing the applicant tracking system before a human reads it. Here's how to actually get through.",
        url: 'https://dev.to/adhikareeprayush/your-resume-is-getting-rejected-by-a-robot-before-a-human-ever-sees-it-3oel',
      },
      {
        index: '04',
        title: "Building a Career Network When You Don't Know a Single Person in Tech",
        description:
          'No industry contacts, no referrals, no "my uncle works at Google"? Here\'s a practical, non-cringe guide for students to build real connections from absolute zero.',
        url: 'https://dev.to/adhikareeprayush/building-a-career-network-when-you-dont-know-a-single-person-in-tech-1fpn',
      },
      {
        index: '05',
        title: 'How to Answer "Tell Me About Yourself" Without Freezing Up',
        description:
          "The question that opens almost every interview trips up more beginners than any technical problem. Here's how to build a short, honest answer and actually deliver it calmly.",
        url: 'https://dev.to/adhikareeprayush/how-to-answer-tell-me-about-yourself-without-freezing-up-47mo',
      },
      {
        index: '06',
        title: 'Side Project Ideas That Actually Impress Recruiters (Not Another To-Do App)',
        description:
          'Skip the tutorial clones. Here are practical side project ideas for student developers, plus what makes a project stand out and how to present it so recruiters remember it.',
        url: 'https://dev.to/adhikareeprayush/side-project-ideas-that-actually-impress-recruiters-not-another-to-do-app-ape',
      },
    ];
    DATA.devto_count = DATA.devto_posts.length;
  }
}

async function setLeetCodeStats() {
  const lcUser = process.env.LEETCODE_USERNAME || USERNAME;
  try {
    const response = await fetch(`https://alfa-leetcode-api.onrender.com/${lcUser}/solved`);
    const data = await response.json();

    if (response.ok && Number.isFinite(data.solvedProblem) && data.solvedProblem > 0) {
      DATA.leetcode_stats = [
        {
          total_solved: String(data.solvedProblem),
          easy_solved: String(data.easySolved || 0),
          medium_solved: String(data.mediumSolved || 0),
          hard_solved: String(data.hardSolved || 0),
        },
      ];
      console.log(`Fetched LeetCode stats for ${lcUser}: ${data.solvedProblem}`);
      return;
    }
    throw new Error('Incomplete LeetCode response');
  } catch (error) {
    console.log('Using fallback LeetCode stats:', error.message);
    DATA.leetcode_stats = [
      {
        total_solved: '300+',
        easy_solved: '180',
        medium_solved: '100',
        hard_solved: '20',
      },
    ];
  }
}

async function setKathmanduWeather() {
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=27.7172&longitude=85.3240&current=temperature_2m,weather_code&timezone=Asia%2FKathmandu';
    const response = await fetch(url);
    const data = await response.json();
    if (response.ok && data.current && Number.isFinite(data.current.temperature_2m)) {
      const temp = Math.round(data.current.temperature_2m);
      const sky = mapWmoCode(data.current.weather_code);
      DATA.kathmandu_weather = `Kathmandu, NP · ${temp}°C ${sky} · GMT+5:45`;
      console.log(`Fetched Kathmandu weather: ${DATA.kathmandu_weather}`);
    }
  } catch (error) {
    console.log('Weather fetch skipped:', error.message);
  }
}

async function setGitHubActivity() {
  try {
    const response = await fetch(
      `https://api.github.com/users/${USERNAME}/events/public?per_page=100`,
      { headers: getGitHubHeaders() }
    );
    const events = await response.json();
    if (!response.ok || !Array.isArray(events)) {
      throw new Error(`Events API HTTP ${response.status}`);
    }

    const pushEvents = events.filter(ev => ev.type === 'PushEvent');
    const latestOther = pushEvents.find(
      ev => ev.repo && ev.repo.name.toLowerCase() !== `${USERNAME}/${USERNAME}`.toLowerCase()
    );

    if (latestOther && latestOther.payload && Array.isArray(latestOther.payload.commits)) {
      const commits = latestOther.payload.commits;
      const lastCommit = commits[commits.length - 1];
      if (lastCommit && lastCommit.message) {
        const repoShort = latestOther.repo.name.split('/')[1] || latestOther.repo.name;
        const subject = sanitizeCell(lastCommit.message.split('\n')[0]);
        const combined = `${repoShort}: ${subject}`;
        DATA.latest_commit = combined.length > 64 ? `${combined.slice(0, 61)}...` : combined;
        if (lastCommit.sha) {
          DATA.latest_commit_url = `https://github.com/${latestOther.repo.name}/commit/${lastCommit.sha}`;
        }
        console.log(`Latest commit: ${DATA.latest_commit}`);
      }
    }

    // Build 24-hour push distribution in Asia/Kathmandu (UTC+5:45)
    if (pushEvents.length >= 5) {
      const buckets = new Array(24).fill(0);
      for (const ev of pushEvents) {
        const ts = new Date(ev.created_at).getTime();
        if (Number.isNaN(ts)) continue;
        const nptDate = new Date(ts + 345 * 60 * 1000);
        buckets[nptDate.getUTCHours()] += 1;
      }
      DATA.hourly_activity = buckets;
      console.log(`Built 24h coding rhythm from ${pushEvents.length} push events`);
    }
  } catch (error) {
    console.log('GitHub activity fetch skipped:', error.message);
  }
}

function getBarColor(height, isDark) {
  if (isDark) {
    if (height >= 68) return '#FAFAFA';
    if (height >= 58) return '#E4E4E7';
    if (height >= 48) return '#A1A1AA';
    if (height >= 38) return '#71717A';
    if (height >= 24) return '#52525B';
    if (height >= 14) return '#3F3F46';
    return '#27272A';
  }
  if (height >= 68) return '#09090B';
  if (height >= 58) return '#27272A';
  if (height >= 48) return '#52525B';
  if (height >= 38) return '#71717A';
  if (height >= 24) return '#A1A1AA';
  if (height >= 14) return '#D4D4D8';
  return '#E4E4E7';
}

function getPeakLabel(buckets) {
  const windows = [
    { label: 'PEAK 00-06', sum: buckets.slice(0, 6).reduce((a, b) => a + b, 0) },
    { label: 'PEAK 06-12', sum: buckets.slice(6, 12).reduce((a, b) => a + b, 0) },
    { label: 'PEAK 12-18', sum: buckets.slice(12, 18).reduce((a, b) => a + b, 0) },
    { label: 'PEAK 18-00', sum: buckets.slice(18, 24).reduce((a, b) => a + b, 0) },
  ];
  windows.sort((a, b) => b.sum - a.sum);
  return windows[0].label;
}

function updateSingleBentoSvg(svgContent, isDark, data) {
  let out = svgContent;
  const stats = data.leetcode_stats && data.leetcode_stats[0];
  if (stats) {
    const easy = Math.max(0, parseInt(stats.easy_solved, 10) || 0);
    const med = Math.max(0, parseInt(stats.medium_solved, 10) || 0);
    const hard = Math.max(0, parseInt(stats.hard_solved, 10) || 0);
    const totalNum = easy + med + hard;
    const totalStr = xmlEscape(stats.total_solved);

    out = out.replace(
      /(<text x="600" y="191"[^>]*>)[^<]+(<\/text>)/,
      `$1${totalStr}$2`
    );
    out = out.replace(
      /(<text x="856" y="189"[^>]*>)[^<]+(<\/text>)/,
      `$1${easy}E · ${med}M · ${hard}H$2`
    );

    if (totalNum > 0) {
      const innerWidth = 252; // 256px total minus two 2px gaps
      const wEasy = Math.max(easy > 0 ? 4 : 0, Math.round((easy / totalNum) * innerWidth));
      const wMed = Math.max(med > 0 ? 4 : 0, Math.round((med / totalNum) * innerWidth));
      const wHard = Math.max(hard > 0 ? 4 : 0, innerWidth - wEasy - wMed);
      const xMed = 600 + wEasy + 2;
      const xHard = xMed + wMed + 2;
      const cEasy = isDark ? '#10B981' : '#059669';
      const cMed = isDark ? '#F59E0B' : '#D97706';
      const cHard = isDark ? '#EF4444' : '#DC2626';
      const clipId = isDark ? 'lb-lc-bar-d' : 'lb-lc-bar-l';
      const barBlock = [
        `<g clip-path="url(#${clipId})">`,
        `    <rect x="600" y="206" width="${wEasy}" height="5" fill="${cEasy}"/>`,
        `    <rect x="${xMed}" y="206" width="${wMed}" height="5" fill="${cMed}"/>`,
        `    <rect x="${xHard}" y="206" width="${wHard}" height="5" fill="${cHard}"/>`,
        `  </g>`,
      ].join('\n');
      out = out.replace(new RegExp(`<g clip-path="url\\(#${clipId}\\)">[\\s\\S]*?<\\/g>`), barBlock);
    }
  }

  if (Number.isFinite(data.devto_count) && data.devto_count > 0) {
    out = out.replace(
      /(<text x="856" y="96"[^>]*>)[^<]+(<\/text>)/,
      `$1${data.devto_count}+ Dev.to guides$2`
    );
  }

  if (Array.isArray(data.hourly_activity) && data.hourly_activity.length === 24) {
    const maxVal = Math.max(1, ...data.hourly_activity);
    const peakLabel = getPeakLabel(data.hourly_activity);
    out = out.replace(
      /(<text x="856" y="278"[^>]*>)[^<]+(<\/text>)/,
      `$1${peakLabel}$2`
    );
    const rects = [];
    for (let i = 0; i < 25; i++) {
      const val = data.hourly_activity[i % 24];
      const h = Math.max(6, Math.round((val / maxVal) * 74));
      const x = 560 + i * 12;
      const y = 378 - h;
      const fill = getBarColor(h, isDark);
      rects.push(`  <rect x="${x}" y="${y}" width="8" height="${h}" rx="2" fill="${fill}"/>`);
    }
    out = out.replace(
      /(<line x1="560" y1="378" x2="856" y2="378"[^>]*\/>)[\s\S]*?(\n\s*<text x="560" y="400")/,
      `$1\n\n  <!-- 25 hourly bars (baseline y=378) -->\n${rects.join('\n')}\n$2`
    );
  }

  return out;
}

function updateBentoSvgs() {
  const targets = [
    { filePath: BENTO_DARK_PATH, isDark: true },
    { filePath: BENTO_LIGHT_PATH, isDark: false },
  ];
  for (const { filePath, isDark } of targets) {
    if (!fs.existsSync(filePath)) continue;
    const raw = fs.readFileSync(filePath, 'utf8');
    const updated = updateSingleBentoSvg(raw, isDark, DATA);
    fs.writeFileSync(filePath, updated, 'utf8');
  }
  console.log('Updated linear-bento SVGs');
}

function generateReadMe() {
  const template = fs.readFileSync(MUSTACHE_MAIN_PATH, 'utf8');
  const output = Mustache.render(template, DATA);
  fs.writeFileSync(README_PATH, output, 'utf8');
  console.log('README.md updated successfully!');
}

async function action() {
  await Promise.all([
    setGitHubRepositories(),
    setDevToPosts(),
    setLeetCodeStats(),
    setKathmanduWeather(),
    setGitHubActivity(),
  ]);
  updateBentoSvgs();
  generateReadMe();
}

if (require.main === module) {
  action().catch(error => {
    console.error('Build failed:', error);
    process.exit(1);
  });
}

module.exports = {
  sanitizeCell,
  xmlEscape,
  mapWmoCode,
  getPeakLabel,
  updateSingleBentoSvg,
};
