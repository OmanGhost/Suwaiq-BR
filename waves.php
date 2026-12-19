<?php
// Shared Erangle population. Bot IDs are negative so player IDs never collide.
function botCells(){
 static $grid=null;
 if($grid!==null)return $grid;
 $grid=[];
 foreach(arena()['boxes'] as $box){
  for($i=floor(($box[0]-1)/20);$i<=floor(($box[3]+1)/20);$i++)
   for($j=floor(($box[2]-1)/20);$j<=floor(($box[5]+1)/20);$j++)
    $grid[(int)($i*1000+$j)][]=$box;
 }
 return $grid;
}
function botFree($x,$z){
 $key=(int)(floor($x/20)*1000+floor($z/20));
 foreach(botCells()[$key]??[] as $b){
  if($b[1]>1.48||$b[4]<.52)continue;
  if($x>$b[0]-.48&&$x<$b[3]+.48&&$z>$b[2]-.48&&$z<$b[5]+.48)return false;
 }
 return hypot($x,$z)<499;
}
function releaseWave(&$r,$elapsed,$radius){
 $players=&$r['players'];
 $waves=(!empty($r['size'])&&$r['total']!==100)?[[0,$r['total']]]:arena()['waves'];
 $r['total']=$waves[count($waves)-1][1];
 foreach($waves as $index=>[$when,$count]){
  if($elapsed<$when)break;
  $r['wave']=$index;
  while(count($players)<$count){
   $team=0;
   if(!empty($r['size'])){
    $counts=array_count_values(array_column($players,'team'));
    $team=1;while(($counts[$team]??0)>=$r['size'])$team++;
   }
   if($team&&$index===0){
     [$x,$z]=teamSpot($r,$team);
     $attempt=0;
   }else for($attempt=0;$attempt<250;$attempt++){
    $angle=mt_rand()/mt_getrandmax()*2*M_PI;
    $distance=sqrt(mt_rand()/mt_getrandmax())*$radius*.89;
    $x=round(sin($angle)*$distance,2);$z=round(cos($angle)*$distance,2);
    if(!botFree($x,$z))continue;
    foreach($players as $id=>$v){
     if($v['hp']&&hypot($x-$v['x'],$z-$v['z'])<($id>0?29:9))continue 2;
    }
    break;
   }
   if($attempt===250)return;
   $n=count($players)+1;
   $players[-$n]=['team'=>$team,'name'=>'Ranger_'.$n,'x'=>$x,'z'=>$z,'base'=>0,'y'=>1.55,
    'yaw'=>atan2($x,$z),'hp'=>MAX_HEALTH,'armor'=>0,'kills'=>0,'hits'=>0,'shots'=>0,
    'slot'=>0,'next'=>$elapsed+mt_rand(20,45)/10];
  }
 }
}
function botSight($a,$b){
 $o=[$a['x'],1.4,$a['z']];
 $d=[$b['x']-$o[0],$b['y']-$o[1],$b['z']-$o[2]];
 $grid=botCells();
 for($i=floor(min($a['x'],$b['x'])/20);$i<=floor(max($a['x'],$b['x'])/20);$i++)
  for($j=floor(min($a['z'],$b['z'])/20);$j<=floor(max($a['z'],$b['z'])/20);$j++)
   foreach($grid[(int)($i*1000+$j)]??[] as $box)
    if(intersectBox($o,$d,$box,1)<1)return false;
 return true;
}
// Smoke hides anyone behind or inside it. Keep aligned with obscured() in game.js.
function smoked($clouds,$a,$b){
 foreach($clouds as $e){
  if(abs(($e['base']??0)-($a['base']??0))>2.4)continue;
  $dx=$b['x']-$a['x'];$dz=$b['z']-$a['z'];
  $t=max(0,min(1,(($e['x']-$a['x'])*$dx+($e['z']-$a['z'])*$dz)/(($dx*$dx+$dz*$dz)?:1)));
  if(hypot($a['x']+$t*$dx-$e['x'],$a['z']+$t*$dz-$e['z'])<4.8)return true;
 }
 return false;
}
function tickBots(&$r,$elapsed,$radius,$now){
 // The room clock limits simulation work independently of the client poll rate.
 $dt=$elapsed-($r['botTick']??0);
 if($dt<.16)return;
 $r['botTick']=$elapsed;
 $dt=min(.25,$dt);
 $players=&$r['players'];
 $assign=[];
 $clouds=array_filter($r['events']??[],fn($e)=>$e['kind']&&$elapsed-$e['at']>=1.2&&$elapsed-$e['at']<=8.6);
 foreach($players as $id=>$v){
   if(!$v['hp']||empty($v['down']))continue;
   $best=INF;$chosen=null;
   foreach($players as $key=>$a){
     if(!standing($a)||!teammates($a,$v))continue;
     if($key>0){
       if(($a['help']??null)===$id&&$now-$a['seen']<.6){$chosen=null;break;}
       continue;
     }
     if(isset($assign[$key]))continue;
     $d=hypot($a['x']-$v['x'],$a['z']-$v['z']);
     if($d<$best){$best=$d;$chosen=$key;}
   }
   if($chosen!==null)$assign[$chosen]=$id;
 }
 foreach($players as $key=>&$b){
  if($key>=0||!$b['hp'])continue;
  if(!empty($b['down'])){
    if(empty($b['progress'])){
      $best=INF;
      foreach($players as $buddy){
        if(!standing($buddy)||!teammates($b,$buddy))continue;
        $d=hypot($buddy['x']-$b['x'],$buddy['z']-$b['z']);
        if($d<$best){$best=$d;$face=atan2($buddy['x']-$b['x'],$buddy['z']-$b['z']);}
      }
      if(is_finite($best)&&$best>2.1){
        $x=$b['x']+sin($face)*.9*$dt;$z=$b['z']+cos($face)*.9*$dt;
        if(botFree($x,$z)){$b['x']=$x;$b['z']=$z;$b['yaw']=$face+M_PI;}
      }
    }
    continue;
  }
  unset($b['help']);$rescue=$assign[$key]??null;$leader=null;
  $target=null;$best=50;
  foreach($players as $id=>$v){
   if(!$v['hp'])continue;
   if(teammates($b,$v)){
     if(empty($v['down']))$leader??=$id;
     continue;
   }
   if($id===$key||!empty($v['down']))continue;
   $dist=hypot($b['x']-$v['x'],$b['z']-$v['z']);
   if($dist<$best&&!($clouds&&smoked($clouds,$b,$v))){$target=$id;$best=$dist;}
  }
  $outside=hypot($b['x'],$b['z'])>$radius-6;
  $side=($key%2)?1:-1;
  $angle=atan2(-$b['x'],-$b['z'])+.51*$side;
  $follow=$leader!==null&&$leader!==$key&&!$outside&&($target===null||hypot($b['x']-$players[$leader]['x'],$b['z']-$players[$leader]['z'])>15);
  if($rescue!==null||$follow){
   $friend=$players[$rescue??$leader];
   $target=null;
   if($rescue!==null&&canHelp($b,$friend)){$b['help']=$rescue;continue;}
   if($rescue===null&&hypot($friend['x']-$b['x'],$friend['z']-$b['z'])<4)continue;
   $angle=atan2($friend['x']-$b['x'],$friend['z']-$b['z']);
  }elseif($target!==null){
   $v=&$players[$target];
   $face=atan2($v['x']-$b['x'],$v['z']-$b['z']);
   if(!$outside)$angle=$face+$side*($best<12?1.85:1.05);
   if($elapsed>=$b['next']){
    $b['next']=$elapsed+mt_rand(8,16)/10;
    if(botSight($b,$v)){
     $b['shots']++;
     if(mt_rand(1,100)<=($target>0?32:49)){
      $damage=BULLET_DAMAGE[0];$absorbed=min($damage,$v['armor']);
      $v['armor']-=$absorbed;$v['hp']=max(0,$v['hp']-$damage+$absorbed);$v['hurt']=$now;
      if(!$v['hp']){
       defeat($players,$target,$key,'VIPER',$now);
      }
     }
    }
   }
   unset($v);
  }
  $b['yaw']=round(($target!==null?$face:$angle)+M_PI,3);
  $step=($rescue!==null||$follow||$outside?5:($target===null?2.7:1.65))*$dt;
  foreach([$angle,$angle+$side*1.57,$angle-$side*1.57] as $move){
   $x=$b['x']+sin($move)*$step;$z=$b['z']+cos($move)*$step;
   if(!botFree($x,$z))continue;
   $b['x']=round($x,2);$b['z']=round($z,2);leaveTrail($r,$key,$b,$now);break;
  }
 }
 unset($b);
}
