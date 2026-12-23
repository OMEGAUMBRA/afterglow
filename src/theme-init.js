(()=>{try{const t=localStorage.getItem('ag_theme_v90');if(t==='anime'||t==='bubblegum'||t==='cafe'){document.documentElement.dataset.theme=t;if(t==='cafe'){const l=document.createElement('link');l.rel='preload';l.as='image';l.href='assets/bg-cafe.webp?v=118';document.head.appendChild(l);}}}catch{}})();

document.addEventListener('DOMContentLoaded', () => {
  const fl = document.getElementById('ag-google-fonts');
  if (fl && fl.media !== 'all') {
    if (fl.sheet) fl.media = 'all';
    else fl.addEventListener('load', () => { fl.media = 'all'; }, { once: true });
  }
});
