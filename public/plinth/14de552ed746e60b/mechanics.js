// The Blender assembly uses radians for both axes. Tilt around the bearing
// before swivelling, so the stylus rises without pulling the pivot out.
const TAU=2*Math.PI;
export const PARK=.23, SWEEP=-.445, REST=.019, CLEAR=.061;
const smooth=x=>x*x*(3-2*x);
const near=(x,y)=>Math.abs(x-y)<.0001;
export function createMechanism(){
  let arm=PARK,lift=REST,velocity=0,brake=0,selector=-.57;
  let previous,move;
  function step(dt,{playing,rpm,pitch=0,progress,track,cue=0,reduced=false,manual=null}){
    const target=playing?SWEEP*progress:PARK;
    const raised=playing?cue*CLEAR:REST;
    const rate=playing&&!reduced ? rpm*(1+pitch/100)*TAU/60 : 0;
    const decay=playing?4.7:8.5;
    // Integrate the motor's exponential approach over the entire interval.
    const blend=-Math.expm1(-decay*dt);
    const turn=reduced?0:rate*dt+(velocity-rate)*blend/decay;
    velocity=reduced?0:velocity+(rate-velocity)*blend;
    if(near(velocity,rate))velocity=rate;
    const lever=rpm>40?.58:-.57,release=playing?.67:0;
    const snap=(a,b)=>reduced||near(a,b)?b:a+(b-a)*(-Math.expm1(-18*dt));
    selector=snap(selector,lever);brake=snap(brake,release);
    // A held pickup disengages the stylus independently of the motor.
    // Always lift clear first, including on a reversal during auto-cue.
    const held=Number.isFinite(manual);
    if(held){
      move=null;
      lift=reduced?CLEAR:Math.min(CLEAR,lift+dt*CLEAR/.10);
      if(lift===CLEAR)arm=Math.max(SWEEP,Math.min(PARK,manual));
    }else if(reduced)move=null;
    else if(previous?.held || (previous?.playing??false)!==playing || playing && (previous?.track!==track ||
      Math.abs(previous.progress-progress)>.025)){
      const distance=Math.abs(target-arm);
      // A manual drop already over its groove needs only the descent.
      const aligned=previous?.held&&distance<.01;
      move={time:lift===CLEAR ? .13 : 0,start:arm,height:lift,sweep:aligned?0:.15+.54*distance};
    }
    previous={playing,progress,track,held};
    if(move){
      move.time+=dt;
      const t=move.time;
      if(t<.13){
        lift=move.height+(CLEAR-move.height)*smooth(t/.13);
      }else if(t<.13+move.sweep){
        lift=CLEAR;
        arm=move.start+(target-move.start)*smooth((t-.13)/move.sweep);
      }else{
        const f=Math.min(1,(t-.13-move.sweep)/.21);
        arm=target;lift=CLEAR+(raised-CLEAR)*smooth(f);
        if(f===1){move=null;lift=raised}
      }
    }else if(!held){arm=target;lift=raised}
    return {turn,arm,lift,brake,selector,contact:!!playing&&!held&&!move&&lift<.001,
      moving:!!(move||held&&lift<CLEAR||velocity||brake!==release||selector!==lever)};
  }
  return {step};
}
