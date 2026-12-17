/* ==========================================================================
   PORTFOLIO CONFIG — single source of truth for personal data.
   Edit this file to update the console, clock, status and project list.
   (Plain JS rather than JSON so the site still works when opened as a file.)
   ========================================================================== */
window.PORTFOLIO = {
  identity: {
    name: 'Amal Kurian Tomy',
    short: 'A.K.T',
    handle: 'AerisWispX',
    role: 'MCA Scholar · Developer · World Builder',
    city: 'Bengaluru',
    origin: 'Pala, Kerala',
    timezone: 'Asia/Kolkata',
    tzLabel: 'IST',
  },
  // used for the live weather in the HUD (Open-Meteo, no key needed)
  weather: { lat: 12.9716, lon: 77.5946 },
  status: {
    available: true,
    label: 'Open to internships & collaborations',
  },
  links: {
    github: 'https://github.com/AerisWispX',
    repos: 'https://github.com/AerisWispX?tab=repositories',
  },
  education: [
    { when: 'Now', title: 'MCA · First year', place: 'Presidency University, Bengaluru' },
    { when: 'Past', title: 'BCA · Graduate', place: 'BVM Holy Cross College, Cherpunkal, Pala, Kerala' },
    { when: 'School', title: 'Class I – XII', place: 'Carmel Public School, Pala, Kerala' },
  ],
  skills: [
    { name: 'Web Blade (front-end)', rank: 9 },
    { name: "Bowman's Bots (automation)", rank: 8 },
    { name: 'Shield of Trust (security)', rank: 8 },
    { name: 'Spyglass (live data)', rank: 7 },
  ],
  arsenal: ['TypeScript', 'JavaScript', 'PHP', 'MySQL', 'Python', 'Node.js', 'Firebase', 'Docker', 'Vite', 'HTML & CSS', 'Bootstrap', 'REST APIs'],
  projects: [
    { key: 'redflag', name: 'Redflag Inspector', repo: 'REDFLAG-INSPECTOR', blurb: 'Phishing & scam inspector with a 0–100 Scam Threat Index.', stack: 'TypeScript · Vite · threat intel · AI' },
    { key: 'careerconnect', name: 'CareerConnect', repo: 'Job-Portal', blurb: 'Job portal for seekers and recruiters.', stack: 'PHP · MySQL · Bootstrap' },
    { key: 'livescore', name: 'LiveScore Hub', repo: 'Sports-LiveScore', blurb: 'Live sports scores and fixtures.', stack: 'JavaScript · REST APIs' },
    { key: 'firechat', name: 'FireChat', repo: 'RealTimeChat', blurb: 'Real-time chat rooms.', stack: 'Firebase · JavaScript' },
    { key: 'broadcast', name: 'WhatsApp Broadcast', repo: 'Whatsapp-Broadcast', blurb: 'Bulk broadcast bot for WhatsApp.', stack: 'Node.js · automation' },
  ],
  // repos hidden from the live `repos` console scan
  hideRepos: /stream|football|watch|github\.io/i,
};
