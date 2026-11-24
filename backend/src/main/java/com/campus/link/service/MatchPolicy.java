package com.campus.link.service;

import com.campus.link.entity.LostItem;

/** Candidate ranking is separate from six-factor evidence and ownership verification. */
public final class MatchPolicy {
 private MatchPolicy(){}
 public static final double PHOTO_WEIGHT=.25;
 public static double rank(MatchScorer.Components c,int[] weights,LostItem lost,Double imageScore){
  return rank(c,weights,lost,imageScore,0);
 }
 public static double rank(MatchScorer.Components c,int[] weights,LostItem lost,Double imageScore,double detailBonus){
  var values=c.values();double sum=0,available=0;
  for(int k=0;k<6;k++){
   if(k==1&&lost.isLocationUncertain()||k==2&&lost.isDateUncertain())continue;
   sum+=values[k]*weights[k];available+=weights[k];
  }
  double base=available==0?0:100*sum/available;
  if(imageScore!=null&&Double.isFinite(imageScore)){
   // Raw image cosine is not a probability. Map weak relevance <= .5 to zero.
   double visual=Math.max(0,Math.min(100,(imageScore-50)*2));
   base=(1-PHOTO_WEIGHT)*base+PHOTO_WEIGHT*visual;
  }
  return Math.round(Math.max(0,Math.min(105,base+detailBonus))*100)/100.0;
 }
 public static boolean notify(MatchScorer.Components c,LostItem lost,Double image,double rank,int threshold){
  if(rank<threshold)return false;
  // With both time and place unknown, show candidates without automatic alerts.
  if(lost.isDateUncertain()&&lost.isLocationUncertain())return false;
  // Preserve the established threshold policy when time and place are known.
  // Additional corroboration is required only when missing inputs were normalized.
  if(!lost.isDateUncertain()&&!lost.isLocationUncertain())return true;
  boolean text=c.name()>=.7&&c.description()>=.5;
  boolean photo=image!=null&&image>=85&&c.name()>=.5;
  return text||photo;
 }
}

