/* Unique identity animation — CCTV monitor wall — scanline flicker-in, steps ease. Safe: no-op without GSAP / reduced motion, never hides content in CSS, transform/opacity only, skips canvas/video/inputs/.reveal. */
(function(){"use strict";if(window.__gsapEnhanceDone)return;window.__gsapEnhanceDone=true;
var gsap=window.gsap;if(!gsap)return;
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var hasST=typeof window.ScrollTrigger!=="undefined";if(hasST)gsap.registerPlugin(window.ScrollTrigger);
function run(){
 var header=document.querySelector("header");
 if(header)gsap.from(header,{y:-14,autoAlpha:0,duration:.6,ease:"steps(6)",clearProps:"transform,opacity,visibility"});
 if(hasST){
  var els=[].slice.call(document.querySelectorAll("main section, .card, .panel, .stat")).filter(function(el){
   return !el.closest("canvas,video,.reveal")&&!el.classList.contains("reveal")&&el.getBoundingClientRect().height>0;});
  els=els.filter(function(el,i){return !els.some(function(o,j){return j!==i&&o.contains(el);});});
  els.slice(0,24).forEach(function(el,i){
   gsap.from(el,Object.assign({},{y:0,x:-26,autoAlpha:0},{duration:.75,delay:(i%4)*.05,ease:"steps(6)",clearProps:"transform,opacity,visibility",
    scrollTrigger:{trigger:el,start:"top 94%",once:true}}));
  });
  setTimeout(function(){els.forEach(function(el){if(gsap.getProperty(el,"opacity")===0)gsap.set(el,{clearProps:"transform,opacity,visibility"});});},4000);
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);else run();
})();
