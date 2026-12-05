import {MathUtils} from 'three';

/** Collision-limited third-person boom. Distances are in world units, angles in radians. */
export class ExteriorOrbit {
  yaw=0;
  pitch=0;
  distance=0;
  private initialized=false;
  private clearTime=0;
  private blockedTime=0;
  private safeDistance=0;

  reset(yaw:number){
    this.yaw=yaw;
    this.initialized=false;
  }

  place(yaw:number,pitch:number,distance:number){
    this.yaw=yaw;
    this.pitch=pitch;
    this.distance=distance;
    this.safeDistance=distance;
    this.clearTime=0;
    this.blockedTime=0;
    this.initialized=true;
  }

  update(yaw:number,pitch:number,dt:number,clearance:(yaw:number,pitch:number)=>number){
    if(!this.initialized){this.place(yaw,pitch,clearance(yaw,pitch));return}
    if(dt<=0)return;
    // Bound motion per displayed frame, including the first frame after a stall.
    dt=Math.min(dt,1/30);
    const turn=Math.atan2(Math.sin(yaw-this.yaw),Math.cos(yaw-this.yaw));
    const step=MathUtils.clamp(turn,-5*dt,5*dt);
    const tilt=MathUtils.clamp(pitch-this.pitch,-3*dt,3*dt);
    const nextYaw=this.yaw+step;
    const nextPitch=this.pitch+tilt;
    const turning=Math.abs(step)+Math.abs(tilt)>.0001;
    const nextLimit=clearance(nextYaw,nextPitch);
    let target=nextLimit;
    if(turning){
      // Look into the turn before the center ray reaches a jamb or the end of a wall.
      const ahead=MathUtils.clamp(step/dt*.46,-.95,.95);
      const aheadPitch=MathUtils.clamp(tilt/dt*.46,-.5,.5);
      for(const fraction of [.25,.5,.75,1]){
        const probePitch=MathUtils.clamp(nextPitch+aheadPitch*fraction,-.16,1.35);
        target=Math.min(target,clearance(nextYaw+ahead*fraction,probePitch));
      }
    }
    const currentLimit=turning?clearance(this.yaw,this.pitch):nextLimit;
    const alreadyBlocked=currentLimit<this.distance-.001;
    this.blockedTime=alreadyBlocked?this.blockedTime+dt:0;
    const closing=target<this.distance;
    const opening=target>this.distance+.02;
    this.clearTime=opening?this.clearTime+dt:0;
    // A moving leaf or one grazing sample can briefly cover the current ray.
    // Handle that foreground immediately without moving the player's framing.
    let ramp=1;
    if(closing&&alreadyBlocked)ramp=MathUtils.smoothstep(this.blockedTime,.12,.28);
    if(opening)ramp=MathUtils.smoothstep(this.clearTime,.10,.24);
    const eased=MathUtils.damp(this.distance,target,closing?15:4,dt);
    const maxTravel=ramp*dt*(closing?2.4:1.4)*Math.max(2,this.distance);
    const desired=Math.abs(target-this.distance)<.002?target:eased;
    this.distance+=MathUtils.clamp(desired-this.distance,-maxTravel,maxTravel);
    // Hold a turn at a newly discovered edge while retracting. If a moving
    // obstacle has caught the current ray, allow turning toward a clearer ray.
    if(this.distance<=nextLimit||nextLimit>=currentLimit){
      this.yaw=nextYaw;
      this.pitch=nextPitch;
      this.safeDistance=nextLimit;
    }else{
      this.safeDistance=currentLimit;
    }
  }

  /** Clip intervening foreground while the presented boom catches up with collision.
   * Depths are measured along the lens axis. The player's silhouette stays in front
   * of the near plane, and the lens retains its field of view and screen scale. */
  foregroundNear(near:number,pivotDepth:number,nearestHeroDepth:number){
    if(this.distance<=this.safeDistance||this.distance===0)return near;
    const blockerDepth=pivotDepth*(1-this.safeDistance/this.distance);
    return Math.max(near,Math.min(blockerDepth,nearestHeroDepth-.15));
  }
}
