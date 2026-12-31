// Midpoint displacement gives each ridge a stable, irregular silhouette.
function ridge(points, seed) {
  function segment([x,y], [u,v]) {
    if (u-x < 3) return 'L'+u+' '+v;
    seed = seed * 16807 % 2147483647;
    const mid = [Math.floor((x+u)/2), Math.round((y+v)/2 + (seed/2147483647-.5)*Math.pow(u-x,.78)*.95)];
    return segment([x,y],mid) + segment(mid,[u,v]);
  }
  return 'M'+points[0].join(' ') + points.slice(1).map((p,i)=>segment(points[i],p)).join('')+'V900H0Z';
}

const layers = [
  ['#a0c7f6',[[0,407],[128,486],[256,420],[322,449],[505,315],[636,421],[800,345]]],
  ['#679deb',[[0,467],[200,535],[312,492],[400,520],[637,368],[800,480]]],
  ['#396ed5',[[0,402],[144,458],[340,574],[465,608],[800,476]]],
  ['#2149ac',[[0,560],[220,642],[404,675],[631,545],[800,500]]],
  ['#123582',[[0,525],[215,621],[354,710],[575,790],[800,696]]],
  ['#092354',[[0,830],[182,798],[371,719],[477,694],[508,688],[585,707],[800,769]]]
].map(([fill,points],i)=> <path key={fill} fill={fill} d={ridge(points,7777+i*1234)} />);

export function Landscape({ compact = false }){
  return <div className="landscape" aria-hidden="true">
    {!compact && <div>Find your<br/>next peak.</div>}
    <svg viewBox="0 0 800 900" preserveAspectRatio="none">
      {layers}
      <path fill="#eaf5ff" d="M505 315l-56 78 34-23-9 33 32-49 17 18-7-22 52 36zM637 368l-81 89 50-33-5 24 31-50 8 21 3-23 66 44z"/>
      <g fill="#102953">
        {[ [425,320,1],[376,360,.67],[468,289,.75],[397,301,.45],[322,321,.47] ].map(([x,y,s])=>
          <path key={x} transform={`translate(${x} ${y}) scale(${s}) rotate(-12)`} d="M-21-6Q-6-6 0 1Q8-6 21-5Q6-3 0 7Q-5-1-21-6"/>)}
        <g transform={compact ? 'translate(503 690) scale(.48 1)' : 'translate(503 690)'}>
          <circle cy="-70" r="8"/><path d="M-11-42L-9-28-16 0H-8L2-25 9 0H20L14-5 10-42Z"/>
          <path fill="#ff6421" d="M-13-58Q0-68 11-57L15-34L-13-32Z"/>
          <rect x="-17" y="-56" width="17" height="22" rx="5"/>
          <path stroke="#102953" strokeWidth="2" d="M22-44L26 3"/>
          <path fill="none" stroke="#ff6421" strokeWidth="7" d="M8-54L15-42 24-45"/>
        </g>
      </g>
    </svg>
  </div>
}


