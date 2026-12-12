// Anonymous local /dashboard, Finfold 1bbfe2e, 1280 x 800. Keep the cards
// and the 16:10 panel on one URL so they can share the browser image cache.
export function finfoldScreen(language,mode){
 const locale=language==='zh'?'zh':'en';
 return '/explore/assets/finfold/agent-'+locale+'-'+(mode==='day'?'light':'dark')+'.webp';
}

export function currentScreen(){
 const html=document.documentElement;
 return finfoldScreen(html.lang,html.dataset.lightMode);
}
