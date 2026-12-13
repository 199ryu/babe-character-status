import motion from './motion.json' with { type: 'json' };

type Theme = keyof typeof motion.clips;

function preparePortrait(frames: string[]): string {
  const count=frames.length;
  const time=(frame:number)=>String(Number((frame/count).toFixed(7)));
  const duration=`${motion.duration}s`;
  const pictures=frames.map((frame,index)=>{
    const times=index===0?['0',time(1),'1']:index===count-1?['0',time(index),'1']:['0',time(index),time(index+1),'1'];
    const values=index===0?['visible','hidden','hidden']:index===count-1?['hidden','visible','visible']:['hidden','visible','hidden','hidden'];
    return `<g class="motion-frame" visibility="${index===0?'visible':'hidden'}"><animate attributeName="visibility" values="${values.join(';')}" keyTimes="${times.join(';')}" dur="${duration}" repeatCount="indefinite" calcMode="discrete"/><image width="${motion.width}" height="${motion.height}" href="${frame}"/></g>`;
  }).join('');
  return `<style>@media(prefers-reduced-motion:reduce){.motion-frame{visibility:hidden!important}.motion-frame:first-of-type{visibility:visible!important}}</style>${pictures}`;
}

// Stages 2 and 3 share a single prepared loop.
const portraits = {
  red: preparePortrait(motion.clips.red),
  pink: preparePortrait(motion.clips.pink),
  purple: preparePortrait(motion.clips.purple),
};

export function renderMotionPortrait(top:number,stage:0|1|2|3|4,theme:Theme):string {
  const crop=motion.crop;
  return `<svg data-character="${theme}" data-motion="stage-${stage}" x="14" y="${top}" width="350" height="464" viewBox="${crop.x} ${crop.y} ${crop.width} ${crop.height}" preserveAspectRatio="xMidYMin slice" overflow="hidden">${portraits[theme]}</svg>`;
}
