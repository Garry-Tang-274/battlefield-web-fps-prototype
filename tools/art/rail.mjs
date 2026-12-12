// Switcher #406 and cylindrical freight wagon. Ribbed weather covers,
// running boards, couplings and two six-point axle trucks; metre scale.
import { stage, block, cord, drum, link, ring, profile, side, orb, writeModel, both, pi, tau } from "./sculpt.mjs";
const black=0x20272a, iron=0x565958, rim=0x85847b, rust=0x905337, red=0xb54225,
  blue=0x22545f, navy=0x243c41, ivory=0xe0d5ad, stripe=0xd7a24f, dark=0x131c1d;
function bogies(p){
  block(p,0,1.036,0,2.89,.316,12.34,black,.045);
  for(const s of both){
    const bogie=stage("",p,0,0,3.92*s);
    block(bogie,0,.706,0,1.945,.258,3.255,iron,.066);
    for(const z of [-1.12,0,1.12]){
      drum(bogie,0,.51,z,.114,2.06,black,"x",14);
      for(const x of both){
        drum(bogie,.739*x,.51,z,.385,.203,black,"x",26);
        ring(bogie,x*.754,.51,z,.358,.044,rim,"x",26);
        drum(bogie,.85*x,.51,z,.308,.04,iron,"x",20);
        drum(bogie,1.04*x,.51,z,.122,.19,iron,"x",16);
        drum(bogie,1.156*x,.51,z,.072,.048,rust,"x",8);
      }
    }
    for(const x of both){
      side(bogie,[[-1.392,.432],[-1.497,.735],[-1.162,.913],[1.162,.913],[1.497,.735],[1.392,.432],[.589,.35],[-.589,.35]],1.042*x,.137,black,.019);
      for(const z of [-.535,.535]){
        for(let i=0;i<6;i++)ring(bogie,1.147*x,.45+i*.064,z,.119,.032,rust,"y",12);
      }
      block(p,1.42*x,.934,3.786*s,.114,.207,4.455,iron,.02);
      block(p,1.44*x,.851,2*s,.188,.353,.32,stripe,.024);
    }
    block(p,0,.827,s*6.233,2.644,.412,.22,red,.046);
    drum(p,0,.873,s*6.399,.23,.6,black,"z",14);
    block(p,0,.875,s*6.751,.36,.28,.23,iron,.038);
    for(const x of both){
      drum(p,.89*x,.94,s*6.471,.128,.351,black,"z");
      drum(p,.89*x,.94,s*6.661,.207,.068,iron,"z");
      cord(p,[[.399*x,.958,s*6.173],[.432*x,.383,s*6.39],[.346*x,.326,s*6.603],[.247*x,.55,s*6.745]],.041,black);
    }
  }
  for(const s of both){
    block(p,s*1.361,1.228,0,.216,.131,12.311,stripe,.014,[],"paint");
    for(let i=0;i<26;i++)drum(p,1.467*s,1.096,-6+i*.47,.021,.06,rim,"x",6);
  }
}
function switcher(p){
  block(p,0,1.506,0,2.497,.617,10.815,navy,.057,[],"paint");
  block(p,0,2.38,-1.99,1.911,1.759,6.73,blue,.073,[],"paint");
  block(p,0,2.158,4.456,1.984,1.279,1.757,blue,.065,[],"paint");
  // High cab with inset glazing and overhanging drip edge.
  profile(p,[[-1.316,1.35],[-1.316,3.907],[-1.049,4.29],[.995,4.29],[1.316,3.903],[1.316,1.35]],2.443,2.65,blue,.043,"paint");
  profile(p,[[-1.431,4.037],[-1.002,4.391],[1.002,4.391],[1.431,4.037],[1.431,3.953],[.993,4.28],[-.993,4.28],[-1.431,3.953]],2.424,3.134,navy,.022);
  block(p,0,1.973,0,2.044,.336,10.764,ivory,.018,[],"paint");
  for(const s of both){
    block(p,.724*s,3.534,3.789,1.163,.773,.096,black,.046);
    block(p,.724*s,3.535,3.846,1.067,.684,.056,0x203a44,.026,[],"visor");
    block(p,.492*s,3.454,3.883,.041,.669,.043,rim);
    block(p,.684*s,3.529,1.069,1.064,.757,.083,dark,.037);
    block(p,.684*s,3.529,1.018,.989,.675,.044,0x1d3137,.022,[],"visor");
    block(p,s*1.329,2.704,2.366,.054,2.251,1.93,navy,.026);
    block(p,s*1.368,3.492,2.356,.044,.793,1.769,0x1a393e,.02,[],"visor");
    block(p,s*1.4,3.493,2.353,.044,.778,.047,rim);
    block(p,s*1.342,2.031,2.443,.066,.286,2.686,ivory,.018,[],"paint");
    link(p,[s*1.454,1.364,1.157],[s*1.454,2.99,1.157],.028,ivory);
    block(p,s*1.402,2.877,1.662,.033,.069,.26,rim,.011);
    for(let i=0;i<5;i++) {
      const z=-4.632+i*1.09;
      block(p,s*.965,2.67,z,.061,.943,1.025,navy,.023,[],"paint");
      for(let k=0;k<11;k++)block(p,1.011*s,2.283+.075*k,z,.026,.037,.948,iron,0,[0,0,-s*.51]);
      for(const y of [2.214,3.041])drum(p,1.014*s,y,z+.467,.018,.044,rim,"x",7);
    }
    block(p,1.014*s,2.333,4.541,.044,.806,1.169,navy,.018);
    for(let i=0;i<9;i++)block(p,1.054*s,2.061+.065*i,4.524,.044,.026,1.1,iron);
    // Along the walkway.
    for(const [a,b,n] of [[-5.631,.888,7],[4.067,5.689,2]]){
      for(let i=0;i<=n;i++)link(p,[1.416*s,1.282,a+(b-a)*i/n],[1.416*s,2.281,a+(b-a)*i/n],.026,stripe);
      for(const y of [1.75,2.274])link(p,[1.416*s,y,a],[1.416*s,y,b],.026,stripe);
    }
    for(const z of both){
      for(let i=0;i<4;i++)block(p,1.288*s,.34+i*.254,z*5.674,.384,.074,.536,iron);
      cord(p,[[1.14*s,1.29,z*5.712],[1.089*s,2.208,z*5.819],[.846*s,2.277,z*5.819],[.447*s,2.277,z*5.819],[.358*s,1.259,z*5.819]],.028,ivory);
      block(p,.711*s,1.671,z*5.406,.413,.278,.08,dark,.028);
      drum(p,.665*s,1.672,z*5.462,.087,.074,0xeddebe,"z",20,"glint");
      drum(p,.825*s,1.672,z*5.462,.06,.074,red,"z",16,"glint");
    }
  }
  for(const z of [-3.945,-1.986]){
    drum(p,0,3.277,z,.812,.132,black,"y",36);
    for(let i=0;i<8;i++)ring(p,0,3.354,z,.114+.095*i,.016,rim,"y",32);
    for(let i=0;i<5;i++){
      const a=tau*i/5;
      link(p,[0,3.369,z],[.794*Math.cos(a),3.369,z+.794*Math.sin(a)],.019,iron);
    }
  }
  drum(p,0,3.54,-.371,.226,.607,iron,"y",23);
  drum(p,0,3.834,-.371,.273,.141,dark,"y",23);
  block(p,0,3.988,3.855,.656,.224,.084,black,.019);
  for(const x of both)drum(p,x*.157,3.979,3.925,.091,.123,ivory,"z",23,"glint");
  for(const z of both){
    block(p,0,1.942,z*5.427,1.965,.289,.038,ivory);
    for(let i=0;i<10;i++)block(p,-.884+.196*i,1.94,z*5.451,.104,.289,.019,red,0,[0,0,.35]);
  }
}
function tank(p){
  drum(p,0,2.634,0,1.377,10.612,ivory,"z",40,"paint");
  for(const s of both){
    orb(p,0,2.634,5.242*s,1.369,1.369,.518,ivory,"paint",28);
    for(const z of [1.61,4.417,5.218])
      ring(p,0,2.634,z*s,1.374,.043,z===4.417?rust:iron,"z",42);
    drum(p,0,2.634,s*3.374,1.394,1.134,red,"z",40,"paint");
    for(const x of both){
      block(p,.874*x,1.482,s*3.576,.554,.629,1.413,iron,.014);
      link(p,[x*.579,4.011,s*1.515],[x*.579,4.785,s*1.515],.026,iron);
    }
    for(const y of [4.422,4.782]){
      link(p,[s*.579,y,-1.505],[s*.579,y,1.505],.026,red);
      link(p,[-.579,y,s*1.505],[.579,y,s*1.505],.026,red);
    }
    block(p,s*1.421,2.645,.4,.027,.012,9.26,rust);
    for(const x of both)link(p,[1.544*s,1.11,.275*x],[1.544*s,4.11,.275*x],.031,iron);
    for(let i=0;i<11;i++)link(p,[s*1.559,1.16+i*.281,-.269],[s*1.559,1.16+i*.281,.269],.021,iron);
  }
  block(p,0,4.035,0,1.22,.09,3.18,iron,.026);
  drum(p,0,4.276,0,.382,.429,black,"y",28);
  drum(p,0,4.481,0,.431,.128,rim,"y",28);
  for(let i=0;i<10;i++)drum(p,.381*Math.cos(i*tau/10),4.573,.381*Math.sin(i*tau/10),.028,.066,iron,"y",7);
}
export async function rail(){
  const loco=stage("switcher"), wagon=stage("cistern");
  bogies(loco);switcher(loco);
  bogies(wagon);tank(wagon);
  await writeModel(loco,"switcher",{distance:.81,ao:44});
  await writeModel(wagon,"cistern",{distance:.67,ao:43});
}
