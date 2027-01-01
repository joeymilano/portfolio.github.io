// Use the archive's order, including ties on the same day. Dates come from
// the existing RSS feed. Neither request is made until the notebook opens.
async function read(path){
 const response=await fetch(path,{cache:'no-cache'});
 if(!response.ok)throw new Error('Writing unavailable');
 return response.text();
}
export async function latestWriting(language,local){
 const [html,rss]=await Promise.all([read(language==='zh'?'/writing/':'/en/writing/'),read('/feed.xml')]);
 const xml=new DOMParser().parseFromString(rss,'application/xml');
 const dates=new Map();
 for(const entry of xml.querySelectorAll('channel > item')){
  const href=entry.querySelector('link')?.textContent.trim();
  const slug=href?.match(/^https:\/\/joeyzhao\.cc\/writing\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/)?.[1];
  const published=Date.parse(entry.querySelector('pubDate')?.textContent);
  if(slug&&Number.isFinite(published))dates.set(slug,new Date(published).toISOString().slice(0,10));
 }
 // An inert template reads headlines without loading thumbnails or running scripts.
 const template=document.createElement('template');
 template.innerHTML=html;
 const recent=[];
 for(const row of template.content.querySelectorAll('a.story-row')){
  const slug=row.getAttribute('href'),title=row.querySelector('h2')?.textContent.trim();
  if(!title||!dates.has(slug)||recent.some(a=>a.slug===slug))continue;
  recent.push(local.find(a=>a.slug===slug)??{slug,date:dates.get(slug),[language]:title});
  if(recent.length===local.length)break;
 }
 if(recent.length!==local.length||recent[0].date<local[0].date||recent.every((a,i)=>a===local[i]))return null;
 return recent;
}
