"use strict";
const PaperDeck=(()=>{
  const order=["maison","nocturne","signaal","portret","meridiaan","raster"];
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  const wrap=value=>((value%order.length)+order.length)%order.length;
  const offset=(index,position)=>wrap(index-position+order.length/2)-order.length/2;
  const ease=t=>t*t*(3-2*t);

  function mount({stage,deck,shadow,cards,mountSample,onSelect,openFront,modalOpen,onReduce,followPageWheel=false}){
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const hover=matchMedia("(hover: hover) and (pointer: fine)");
    let target=0,position=0,velocity=0,gesture=null,suppressClick=false;
    let frame=0,lastFrame=null,drawnPosition=null,tiltX=0,tiltY=0;

    function drawCards(){
      if(drawnPosition===position)return;
      drawnPosition=position;
      cards.forEach(({card,light},i)=>{
        const distance=offset(i,position),sign=Math.sign(distance),d=Math.abs(distance);
        const pose=i===wrap(Math.round(position))?"front":d<1.5?(sign<0?"left":"right"):"back";
        if(card.dataset.pose!==pose)card.dataset.pose=pose;
        if(d>=2){card.style.opacity="0";return}
        mountSample?.(cards[i]);
        const t=Math.min(d,1),side=ease(t),rear=ease(Math.max(0,d-1));
        // The two pages clear each other at the point where their stacking order changes.
        const arc=Math.sin(Math.PI*t)**2;
        const x=sign*(32*side+34*arc-8*rear),y=-1+5*side-5*arc+3*rear;
        const roll=-2.2+(sign*11.5+2.2)*side+sign*2*arc;
        const yaw=sign*(3*side+19*arc),scale=1-.17*side-.09*rear-.035*arc;
        card.style.transform="translate3d("+x.toFixed(3)+"%,"+y.toFixed(3)+"%,0) perspective(950px) rotateZ("+roll.toFixed(2)+"deg) rotateY("+yaw.toFixed(2)+"deg) scale("+scale.toFixed(5)+")";
        card.style.opacity=(1-rear).toFixed(4);
        light.style.opacity=(.13+.61*side+.14*rear).toFixed(3);
      });
    }
    function settle(){
      position=target;velocity=0;lastFrame=null;drawCards();
    }
    function tick(now){
      frame=0;
      const moving=!gesture?.dragging&&(position!==target||velocity!==0);
      if(moving){
        const dt=lastFrame===null?0:clamp((now-lastFrame)/1000,0,.064);
        // Exact critically damped spring. Retargeting keeps the current position and velocity.
        const anchor=position+clamp(target-position,-1.35,1.35);
        const frequency=14,delta=position-anchor,slope=velocity+frequency*delta,decay=Math.exp(-frequency*dt);
        position=anchor+(delta+slope*dt)*decay;
        velocity=(velocity-frequency*slope*dt)*decay;
        if(Math.abs(position-target)<.0008&&Math.abs(velocity)<.01)settle();
      }
      drawCards();
      deck.style.transform="perspective(1050px) rotateX("+(-tiltY*3.1).toFixed(2)+"deg) rotateY("+(tiltX*4.4).toFixed(2)+"deg)";
      const spread=Math.sin(Math.PI*position)**2;
      shadow.style.transform="translate3d("+(-tiltX*9+clamp(velocity,-3,3)*2).toFixed(1)+"px,0,0) rotate(-4deg) scaleX("+(1+.21*spread).toFixed(3)+")";
      shadow.style.opacity=(1-.20*spread).toFixed(3);
      if(!gesture?.dragging&&(position!==target||velocity!==0)){lastFrame=now;schedule()}
      else lastFrame=null;
    }
    function schedule(){
      if(lastFrame===null)lastFrame=performance.now();
      if(!frame)frame=requestAnimationFrame(tick);
    }
    function releasePointer(){
      if(!gesture)return;
      const {id,dragging}=gesture;gesture=null;suppressClick=dragging;
      stage.classList.remove("is-dragging");
      if(stage.hasPointerCapture(id))stage.releasePointerCapture(id);
    }
    function select(stop){
      releasePointer();
      const direction=Math.sign(stop-target);
      stop-=Math.trunc((stop-position)/cards.length)*cards.length;
      target=stop;const active=wrap(stop);mountSample?.(cards[active]);
      if(reduce.matches||modalOpen())settle();else schedule();
      onSelect(active,direction);
    }
    function rest(){tiltX=0;tiltY=0;schedule()}
    reduce.addEventListener("change",()=>{
      if(reduce.matches){onReduce?.();settle()}
      rest();
    });

    let wheelTime=-Infinity,wheelStepTime=-Infinity,wheelSum=0,wheelSign=0,wheelUsed=false,previousDelta=0,reverseSum=0;
    stage.addEventListener("wheel",e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||!e.cancelable||gesture||modalOpen())return;
      const horizontal=Math.abs(e.deltaX)>Math.abs(e.deltaY),page=document.scrollingElement;
      const pageScroll=!horizontal&&!e.shiftKey&&page&&page.scrollHeight>page.clientHeight+2;
      if(pageScroll&&!followPageWheel)return;
      const unit=e.deltaMode===1?16:e.deltaMode===2?stage.clientWidth:1;
      const delta=(horizontal?e.deltaX:e.deltaY)*unit,magnitude=Math.abs(delta);
      if(!delta)return;
      if(!pageScroll)e.preventDefault();
      const now=e.timeStamp,sign=Math.sign(delta);
      const gap=now-wheelTime;
      const repeatedNotch=gap>=45&&Math.abs(magnitude-previousDelta)<Math.max(1,magnitude*.08);
      const newPush=now-wheelStepTime>240&&magnitude>=24&&(e.deltaMode!==0||magnitude>previousDelta*1.65||repeatedNotch);
      reverseSum=sign!==wheelSign?reverseSum+magnitude:0;
      const reverse=sign!==wheelSign&&(reverseSum>=8||!wheelUsed);
      if(gap>155||reverse||newPush){
        wheelSum=reverse&&gap<=155?sign*(reverseSum-magnitude):0;
        wheelUsed=false;wheelSign=sign;reverseSum=0;
      }
      wheelTime=now;previousDelta=magnitude;
      if(wheelUsed||sign!==wheelSign)return;
      wheelSum+=delta;
      if(Math.abs(wheelSum)>=20){
        wheelUsed=true;wheelStepTime=now;select(target+Math.sign(wheelSum));
      }
    },{passive:false});

    function trackDrag(e){
      const dx=e.clientX-gesture.x,elapsed=clamp(e.timeStamp-gesture.lastTime,1,1000);
      const speed=(gesture.lastX-e.clientX)/gesture.travel*1000/elapsed;
      const weight=1-Math.exp(-elapsed/32);
      gesture.speed+=(clamp(speed,-6,6)-gesture.speed)*weight;
      gesture.lastX=e.clientX;gesture.lastTime=e.timeStamp;
      if(!reduce.matches){
        position=gesture.origin+clamp(-dx/gesture.travel,-1.08,1.08);
        velocity=0;schedule();
      }
    }
    stage.addEventListener("pointerdown",e=>{
      if(!e.isPrimary||e.button!==0)return;
      suppressClick=false;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastTime:e.timeStamp,speed:0,
        travel:clamp(stage.getBoundingClientRect().width*.48,145,350),origin:position,dragging:false};
    });
    stage.addEventListener("pointermove",e=>{
      if(!e.isPrimary)return;
      if(gesture?.id===e.pointerId){
        const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
        if(!gesture.dragging&&Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){gesture=null;suppressClick=true;rest();return}
        if(!gesture.dragging&&Math.abs(dx)>9&&Math.abs(dx)>Math.abs(dy)*1.2){
          gesture.dragging=true;gesture.origin=position;tiltX=0;tiltY=0;
          stage.setPointerCapture(e.pointerId);stage.classList.add("is-dragging");
        }
        if(gesture.dragging)trackDrag(e);
      }else if(!gesture&&e.pointerType==="mouse"&&hover.matches&&!reduce.matches){
        const r=stage.getBoundingClientRect();
        tiltX=Math.max(-1,Math.min(1,2*(e.clientX-r.left)/r.width-1));
        tiltY=Math.max(-1,Math.min(1,2*(e.clientY-r.top)/r.height-1));schedule();
      }
    });
    function end(e,commit){
      if(gesture?.id!==e.pointerId)return;
      const dx=e.clientX-gesture.x,dragged=gesture.dragging,origin=gesture.origin;
      if(dragged&&gesture.lastX!==e.clientX)trackDrag(e);
      const exitSpeed=gesture.speed*Math.exp(-Math.max(0,e.timeStamp-gesture.lastTime)/55);
      const progress=-dx/gesture.travel;
      const flick=Math.abs(dx)>=16&&Math.sign(progress)===Math.sign(exitSpeed)&&Math.abs(exitSpeed)>1.05;
      releasePointer();
      rest();
      if(!dragged)return;
      velocity=commit?clamp(exitSpeed,-3,3):0;
      let stop=target;
      if(commit){
        stop=Math.round(origin);
        if(Math.abs(progress)>.22||flick)stop=progress>0?Math.floor(origin+.08)+1:Math.ceil(origin-.08)-1;
      }
      select(stop);
    }
    stage.addEventListener("pointerup",e=>end(e,true));
    stage.addEventListener("pointercancel",e=>end(e,false));
    stage.addEventListener("lostpointercapture",e=>{
      if(e.target===stage&&!stage.hasPointerCapture(e.pointerId))end(e,false);
    });
    stage.addEventListener("pointerleave",()=>{if(!gesture?.dragging){gesture=null;rest()}});
    stage.addEventListener("click",e=>{
      if(suppressClick){suppressClick=false;return}
      const card=e.target.closest(".specimen-card");
      if(!card||card.dataset.pose==="back")return;
      const index=cards.findIndex(item=>item.card===card);
      if(index<0)return;
      const front=card.dataset.pose==="front";
      select(Math.round(position+offset(index,position)));
      if(front)openFront();
    });
    drawCards();select(0);
    return {
      step:delta=>select(target+delta),
      settle(){releasePointer();settle()}
    };
  }
  return {order,mount};
})();
