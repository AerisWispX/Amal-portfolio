const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');revealObserver.unobserve(entry.target)}}),{threshold:.13});
document.querySelectorAll('.reveal').forEach(el=>revealObserver.observe(el));

// A small cursor light adds depth on desktop without affecting touch devices.
const glow=document.querySelector('.cursor-glow');
if(glow&&!reducedMotion&&matchMedia('(pointer:fine)').matches){window.addEventListener('pointermove',e=>{glow.style.left=`${e.clientX}px`;glow.style.top=`${e.clientY}px`},{passive:true})}

// Layer the hero scene gently with scroll and pointer movement.
const scene=document.querySelector('.orb-scene');
if(scene&&!reducedMotion){let frame=0;const updateScene=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const scroll=window.scrollY;scene.style.setProperty('--scene-y',`${Math.min(scroll*.08,42)}px`);scene.style.opacity=String(Math.max(.12,1-scroll/850))})};window.addEventListener('scroll',updateScene,{passive:true});if(matchMedia('(pointer:fine)').matches){window.addEventListener('pointermove',e=>{const x=(e.clientX/innerWidth-.5)*10;const y=(e.clientY/innerHeight-.5)*8;scene.style.setProperty('--tilt-x',`${y}deg`);scene.style.setProperty('--tilt-y',`${x}deg`)},{passive:true})}}

// Turn public repositories into real project cards when GitHub is available.
const projects=document.querySelector('#projects');
const escapeHTML=value=>String(value||'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
fetch('https://api.github.com/users/AerisWispX/repos?sort=updated&per_page=6',{headers:{Accept:'application/vnd.github+json'}})
  .then(response=>{if(!response.ok)throw new Error('GitHub API unavailable');return response.json()})
  .then(repos=>{if(!Array.isArray(repos)||!repos.length)return;projects.innerHTML=repos.slice(0,4).map((repo,index)=>{const color=index%2?'art-orange':'art-cyan';const title=escapeHTML(repo.name.replace(/[-_]/g,' '));const description=escapeHTML(repo.description||'A project from my GitHub workshop.');const language=escapeHTML(repo.language||'OPEN SOURCE');const stars=Number(repo.stargazers_count)||0;return `<a class="project-card reveal visible" href="${escapeHTML(repo.html_url)}" target="_blank" rel="noreferrer"><div class="project-art ${color}"><span class="art-grid"></span>${index%2?'<div class="art-sun"></div><div class="art-horizon"></div><span class="art-terrain"></span>':'<div class="art-orbit"><i></i></div>'}<span class="art-word">${String(index+1).padStart(2,'0')}</span><span class="art-tag">${language} / ${String(index+1).padStart(2,'0')}</span></div><div class="project-info"><div><span class="project-type">${stars?`★ ${stars} STARS`:'GITHUB PROJECT'}</span><h3>${title}<span>↗</span></h3><p>${description}</p></div><span class="project-arrow">↗</span></div><div class="project-meta"><span>${language}</span><span>${repo.fork?'OPEN SOURCE FORK':'UPDATED '+new Date(repo.updated_at).toLocaleDateString('en',{month:'short',year:'numeric'}).toUpperCase()}</span></div></a>`}).join('')})
  .catch(()=>{/* Keep the handcrafted project cards available offline. */});
