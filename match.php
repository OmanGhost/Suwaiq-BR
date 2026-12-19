<?php
require_once __DIR__.'/waves.php';
const REJOIN_SECONDS=120;
// Keep aligned with maxHealth in realism.js and the weapon power in store.js.
const MAX_HEALTH=120;
// Longest delay the server makes up for when it judges a shot.
const MAX_REWIND=.4;
// VIPER, TALON, PULSE, EMBER. Speed is in meters per second.
const BULLET_DAMAGE=[24,80,24,40];
const BULLET_SPEED=[880,760,400,800];
// Simulation advances under the room row lock. Positions are client predicted.
function arena($key=null){
 static $maps=[],$current='canyon';
 if($key!==null)$current=$key==='erangle'?'erangle':'canyon';
 $file=$current==='erangle'?'erangle.json':'arena.json';
 return $maps[$current]??=json_decode(file_get_contents(__DIR__.'/'.$file),true);
}
function walkHeight($x,$z,$requested){
 foreach(arena()['buildings']??[] as [$cx,$cz,$floors]){
   $dx=$x-$cx;$dz=$z-$cz;
   if(abs($dx)>5||abs($dz)>4)continue;
   $stairs=$dx< -2.4&&abs($dz)<2;
   $rise=$stairs?(2-$dz)*.9:0;
   $level=max(0,min($floors-($stairs?2:1),round(($requested-$rise)/3.6)));
   return $level*3.6+$rise;
 }
 return 0;
}
function teammates($a,$b){
 return !empty($a['team'])&&$a['team']===($b['team']??0);
}
function standing($p){return $p['hp']>0&&empty($p['down']);}
function canHelp($p,$v){
 if(hypot($p['x']-$v['x'],$p['z']-$v['z'])>3||abs($p['base']-$v['base'])>1)return false;
 return clearDistance([$p['x'],$p['base']+.8,$p['z']],[$v['x']-$p['x'],$v['base']-$p['base'],$v['z']-$p['z']],1)>=1;
}
function defeat(&$players,$id,$by,$cause,$now){
 $p=&$players[$id];
 $event=['by'=>$by,'cause'=>$cause,'at'=>$now];
 if(!empty($p['team'])){
   foreach($players as $other=>$friend){
     if($id!==$other&&teammates($p,$friend)&&standing($friend)){
       $p['crawlAt']=$now;$p['down']=$now+24;$p['hp']=1;$p['y']=$p['base']+.59;$p['knock']=$event;$p['progress']=0;
       unset($p['help']);return;
     }
   }
 }
 $p['death']=$event;
 if(isset($players[$by]))$players[$by]['kills']++;
}
function rescues(&$players,$now,$dt){
 $active=[];
 foreach($players as $id=>$p)if(standing($p))$active[$p['team']][$id]=$p;
 foreach($players as $id=>&$p){
   if(!$p['hp']||empty($p['down']))continue;
   $friends=$active[$p['team']]??[];
   if(!$friends||$now>=$p['down']){
     $p['hp']=0;$p['death']=$p['knock'];$p['death']['at']=$now;
     $by=$p['death']['by'];if(isset($players[$by]))$players[$by]['kills']++;
     unset($p['down']);continue;
   }
   $help=false;
   foreach($friends as $key=>$a){
     if(($a['help']??null)===$id&&($key<0||$now-$a['seen']<.6)&&canHelp($a,$p)){$help=true;break;}
   }
   $p['progress']=$help?$p['progress']+min(.25,$dt):0;
   if($p['progress']>=3){
     unset($p['down'],$p['knock'],$p['progress']);$p['hp']=40;$p['hurt']=$now;$p['y']=$p['base']+1.55;
   }
 }
 unset($p);
}
function teamSpot($r,$team){
 $large=$r['map']==='erangle';
 foreach($r['players'] as $friend)if(($friend['team']??0)===$team&&isset($friend['x'])){$anchor=$friend;break;}
 for($i=0;$i<200;$i++){
   $angle=mt_rand(0,628)/100;
   if(isset($anchor)&&$i<120){
     $x=$anchor['x']+cos($angle)*(2+$i*.08);$z=$anchor['z']+sin($angle)*(2+$i*.08);
   }elseif($team<=2&&$i<120){
     $x=mt_rand(-5,5);$z=($large?329:72)-($team-1)*38+mt_rand(-3,3);
   }else{
     $range=($large?435:84)*sqrt(mt_rand(0,1000)/1000);
     $x=sin($angle)*$range;$z=cos($angle)*$range;
   }
   if(!botFree($x,$z))continue;
   foreach($r['players'] as $v)if(isset($v['x'])&&hypot($v['x']-$x,$v['z']-$z)<($v['team']===$team?1.5:13))continue 2;
   return [$x,$z];
 }
 return arena()['spawns'][0];
}
function beginRound(&$r,$now){
 $map=arena($r['map']??'canyon');
 $r['phase']='playing';$r['start']=$now+5;$r['last']=$r['start'];$r['taken']=[];$r['events']=[];$i=0;
 foreach($r['players'] as &$p){
 [$x,$z]=$map['spawns'][$i++];
 if(!empty($r['size']))[$x,$z]=teamSpot($r,$p['team']);
 $p+=['x'=>$x,'z'=>$z,'y'=>1.55,'base'=>0,'yaw'=>(($r['map']??'')==='erangle'?0:($i===2?M_PI:($i===3?0:atan2($x,$z-59)))),'hp'=>MAX_HEALTH,'armor'=>0,'kills'=>0,'hits'=>0,'shots'=>0,'slot'=>0,'hurt'=>0,'lastShot'=>0,'kits'=>0,'charges'=>[2,2],'ammoPacks'=>0,'pickup'=>'','picked'=>0];
 }
 unset($p);
 if(!empty($r['size'])){
 $r['total']=$r['format']==='squad'?(isset($map['waves'])?100:16):$r['limit'];
 releaseWave($r,0,isset($map['waves'])?500:100);
 }elseif(isset($map['waves']))releaseWave($r,0,500);
}
function intersectBox($o,$d,$box,$max){
 $low=0;$high=$max;
 for($i=0;$i<3;$i++){
 if(abs($d[$i])<.00001){if($o[$i]<$box[$i]||$o[$i]>$box[$i+3])return $max;continue;}
 $a=($box[$i]-$o[$i])/$d[$i];$b=($box[$i+3]-$o[$i])/$d[$i];
 $low=max($low,min($a,$b));$high=min($high,max($a,$b));
 if($high<$low)return $max;
 }
 return $low;
}
function clearDistance($o,$d,$max){
 foreach(arena()['boxes'] as $box)$max=intersectBox($o,$d,$box,$max);
 return $max;
}
// Headshots raise the fixed bullet damage. Keep aligned with realism.js.
function shotZone($o,$d,$v){
 $x=$v['x']-$o[0];$y=$v['y']+.25-$o[1];$z=$v['z']-$o[2];
 $along=$x*$d[0]+$y*$d[1]+$z*$d[2];
 return hypot(hypot($x-$d[0]*$along,$y-$d[1]*$along),$z-$d[2]*$along)<=.2?'head':'body';
}
// Recent positions, so a shot is judged by where its shooter saw the target.
function leaveTrail(&$r,$id,$p,$now){
 $trail=$r['trail'][$id]??[];
 $trail[]=[round($now-$r['start'],3),round($p['x'],2),round($p['z'],2),round($p['y'],2),round($p['base']??0,2)];
 // Keep one sample older than the window, to interpolate from.
 while(count($trail)>2&&$trail[1][0]<$now-$r['start']-MAX_REWIND-.35)array_shift($trail);
 $r['trail'][$id]=$trail;
}
function seenAt($r,$id,$p,$time){
 $trail=$r['trail'][$id]??[];$i=count($trail)-1;$time-=$r['start'];
 if($i<0||$time>=$trail[$i][0])return $p;
 while($i>0&&$trail[$i][0]>$time)$i--;
 $a=$trail[$i];$b=$trail[$i+1]??$a;
 $k=$b[0]>$a[0]?max(0,min(1,($time-$a[0])/($b[0]-$a[0]))):0;
 foreach(['x','z','y','base'] as $n=>$field)$p[$field]=$a[$n+1]+($b[$n+1]-$a[$n+1])*$k;
 return $p;
}
function shotDamage($slot,$zone){
 return (int)round(BULLET_DAMAGE[$slot]*($zone==='head'?[2.3,2.5,1.9,2.35][$slot]:1));
}
// One request carries every shot since the previous one. Each shot takes its turn
// on a clock that may only reach back as far as the gap between the two requests.
function fireShots(&$r,$id,$in,$now){
 $p=&$r['players'][$id];
 $shots=$in['shots']??(isset($in['shot'])?[$in['shot']]:[]);
 if(!is_array($shots))return;
 $reach=min(1,max(.25,$now-($p['synced']??$now)+.1));
 foreach(array_slice($shots,0,12) as $shot){
 if(!is_array($shot)||!is_numeric($shot['yaw']??null)||!is_numeric($shot['pitch']??null))continue;
 if(!is_finite((float)$shot['yaw'])||!is_finite((float)$shot['pitch']))continue;
 // Numbered shots can be resent safely after a failed request.
 if(isset($shot['n'])){
 if((int)$shot['n']<=($p['shotSeq']??0))continue;
 $p['shotSeq']=(int)$shot['n'];
 }
 $at=max($p['fireAt']??0,$now-$reach);
 if($at>$now)continue;
 $slot=max(0,min(3,(int)($shot['slot']??0)));
 $p['fireAt']=$at+[.078,.94,.065,.30][$slot];
 $age=max(0,min($reach,(float)($shot['age']??0)));
 fireShot($r,$id,$slot,$shot,$now-$age);
 }
}
// Height above the line of sight, zeroed at 100 m. Keep aligned with bulletRise() in realism.js.
function pathPoint($b,$s){
 $rise=9.81/(2*BULLET_SPEED[$b['slot']]**2)*$s*(100-$s);
 return [$b['o'][0]+$b['d'][0]*$s,$b['o'][1]+$b['d'][1]*$s+$rise,$b['o'][2]+$b['d'][2]*$s];
}
function pathPiece($b,$from,$to){
 $p=pathPoint($b,$from);$q=pathPoint($b,$to);
 $v=[$q[0]-$p[0],$q[1]-$p[1],$q[2]-$p[2]];
 $length=hypot(hypot($v[0],$v[1]),$v[2])?:1e-9;
 return [$p,[$v[0]/$length,$v[1]/$length,$v[2]/$length],$length];
}
// Distance along the path to the first wall or the ground.
function pathLimit($b,$limit){
 $grid=botCells();
 for($s=0;$s<$limit;$s+=40){
 $end=min($limit,$s+40);
 [$p,$v,$length]=pathPiece($b,$s,$end);
 $reach=$v[1]<0?min($length,-$p[1]/$v[1]):$length;
 $x=$p[0]+$v[0]*$length;$z=$p[2]+$v[2]*$length;
 for($i=floor(min($x,$p[0])/20);$i<=floor(max($x,$p[0])/20);$i++)
  for($j=floor(min($z,$p[2])/20);$j<=floor(max($z,$p[2])/20);$j++)
   foreach($grid[(int)($i*1000+$j)]??[] as $box)$reach=intersectBox($p,$v,$box,$reach);
 if($reach<$length)return $s+($end-$s)*max(0,$reach)/$length;
 }
 return $limit;
}
function fireShot(&$r,$id,$slot,$shot,$fired){
 $p=&$r['players'][$id];
 $p['slot']=$slot;$p['lastShot']=$fired;$p['shots']++;
 $yaw=(float)$shot['yaw'];$pitch=(float)$shot['pitch'];
 $o=[$p['x'],$p['y'],$p['z']];
 $d=[-sin($yaw)*cos($pitch),sin($pitch),-cos($yaw)*cos($pitch)];
 $bullet=['by'=>$id,'slot'=>$slot,'o'=>$o,'d'=>$d,'at'=>$fired-.03,'gone'=>0];
 $view=$shot['view']??null;
 if(is_int($view)||is_float($view))$bullet['lag']=max(0,min(MAX_REWIND,$fired-.03-$view));
 $range=$bullet['range']=pathLimit($bullet,isset(arena()['buildings'])?1010:210);
 // Keep only the latest accepted shot for each player's visual feedback.
 $p['shotFX']=[$o,$d,$range,null,null,null,$slot];
 // Credit 30 ms for the trip to the server, so close shots land at once.
 $r['bullets'][]=$bullet;
}
// Move every bullet along its path and test it against current positions.
function flyBullets(&$r,$now){
 if(empty($r['bullets']))return;
 $players=&$r['players'];$left=[];
 foreach($r['bullets'] as $b){
 $to=min($b['range'],BULLET_SPEED[$b['slot']]*max(0,$now-$b['at']));
 $target=null;
 // Start a little early to catch targets that step in between two updates.
 for($s=max(0,$b['gone']-1);$s<$to&&$target===null;$s+=60){
 [$p,$v,$length]=pathPiece($b,$s,min($to,$s+60));
 $when=$b['at']+min($to,$s+60)/BULLET_SPEED[$b['slot']]-($b['lag']??0);
 $reach=$length+.001;
 foreach($players as $other=>$a){
 if($other===$b['by']||!standing($a)||teammates($players[$b['by']],$a))continue;
 if(isset($b['lag']))$a=seenAt($r,$other,$a,$when);
 $t=intersectBox($p,$v,[$a['x']-.53,max($a['base']??0,$a['y']-1.55),$a['z']-.53,$a['x']+.53,$a['y']+.45,$a['z']+.53],$reach);
 if($t<$reach){$reach=$t;$target=$other;$seen=$a;}
 }
 }
 if($target!==null){strike($players,$b,$target,$seen,$p,$v,$reach,$now);continue;}
 if($to<$b['range']){$b['gone']=$to;$left[]=$b;}
 }
 $r['bullets']=$left;
}
function strike(&$players,$b,$target,$seen,$o,$d,$range,$now){
 $id=$b['by'];$slot=$b['slot'];
 $p=&$players[$id];$v=&$players[$target];
 $zone=shotZone($o,$d,$seen);
 $p['landed']=($p['landed']??0)+1;
 $p['hitFX']=[[$o[0]+$d[0]*$range,$o[1]+$d[1]*$range,$o[2]+$d[2]*$range],$d,$v['armor']>0?'armor':'player',$target];
 $p['hits']++;if($zone==='head')$p['heads']=($p['heads']??0)+1;
 $v['hurt']=$now;
 $power=shotDamage($slot,$zone);$absorb=min($power,$v['armor']);$v['armor']-=$absorb;
 $p['dealt']=($p['dealt']??0)+$absorb+min($v['hp'],$power-$absorb);
 $v['hp']=max(0,$v['hp']-$power+$absorb);
 if(!$v['hp']){
 defeat($players,$target,$id,['VIPER','TALON','PULSE','EMBER'][$slot],$now);
 }
}
function advanceRound(&$r,$id,$in,$now){
 $players=&$r['players'];$p=&$players[$id];
 $elapsed=$now-$r['start'];if($elapsed<0)return;
 $dt=max(0,$now-$r['last']);$r['last']=$now;
 $large=($r['map']??'')==='erangle';
 arena($r['map']??'canyon');
 $extent=$large?500:100;
 $radius=max(2,min($extent,$extent-($elapsed-($large?45:15))*($large?1.45:.73)));
 foreach($players as $actorId=>&$a){
 if(!$a['hp'])continue;
 if($actorId>0&&$now-$a['seen']>REJOIN_SECONDS){$a['hp']=0;$a['death']=['by'=>null,'cause'=>'DISCONNECTED','at'=>$now];}
 elseif(!empty($a['down']))continue;
 elseif(hypot($a['x'],$a['z'])>$radius){
 $a['hp']=max(0,$a['hp']-$dt*($elapsed>($large?380:145)?30:9));$a['hurt']=$now;if(!$a['hp'])defeat($players,$actorId,null,'ZONE',$now);
 }elseif($actorId>0&&$now-$a['hurt']>6)$a['hp']=min(MAX_HEALTH,$a['hp']+4*$dt);
 }
 unset($a);
 // Requests overlap, so a late one must not replace newer input. Its shots and throws are in the newer one too.
 if(is_string($in['link']??null)&&strlen($in['link'])<=40&&is_numeric($in['seq']??null)){
 $seq=(int)$in['seq'];
 if(($p['link']??null)===$in['link']&&$seq<=$p['seq'])$in=['late'=>true,'help'=>$p['help']??0];
 else{
 $p['link']=$in['link'];$p['seq']=$seq;
 if(is_numeric($in['ping']??null))$p['ping']=max(0,min(9999,(int)$in['ping']));
 }
 }
 $help=(int)($in['help']??0);
 unset($p['help']);
 if(standing($p)&&!empty($players[$help]['down'])&&$players[$help]['hp']&&teammates($players[$help],$p)&&canHelp($p,$players[$help]))$p['help']=$help;
 if($p['hp']&&!empty($p['down'])&&isset($in['x'],$in['z'],$in['yaw'])){
   $dx=(float)$in['x']-$p['x'];$dz=(float)$in['z']-$p['z'];
   $distance=hypot($dx,$dz);
   $budget=min(.6,max(0,$now-($p['crawlAt']??$now))*1.1);
   $p['yaw']=(float)$in['yaw'];
   if($distance>0&&$budget>0){
     $factor=min(1,$budget/$distance);
     $x=$p['x']+$dx*$factor;$z=$p['z']+$dz*$factor;
     $base=walkHeight($x,$z,$p['base']);
     if(hypot($x,$z)<=$extent-.99&&abs($base-$p['base'])<.46&&
        clearDistance([$p['x'],$p['base']+.6,$p['z']],[$x-$p['x'],$base-$p['base'],$z-$p['z']],1)>=1){
       $p['x']=$x;$p['z']=$z;$p['base']=$base;$p['y']=$base+.59;
     }
     $p['crawlAt']=$now-max(0,$budget-$distance)/1.1;
   }
 }
 if(standing($p)&&empty($p['help'])&&isset($in['x'],$in['z'])){
 $x=(float)$in['x'];$z=(float)$in['z'];
 if(hypot($x,$z)<=$extent-.99){
 $p['x']=$x;$p['z']=$z;$p['yaw']=(float)$in['yaw'];$base=walkHeight($x,$z,(float)($in['base']??0));
 $p['base']=$base;$p['y']=max($base+.58,min($base+2.7,(float)$in['y']));
 }
 $p['kits']??=0;
 if(!empty($in['heal'])&&is_string($in['heal'])&&($p['lastHeal']??null)!==$in['heal']&&$p['kits']>0&&$p['hp']<MAX_HEALTH){
 $p['lastHeal']=$in['heal'];
 $p['hp']=min(MAX_HEALTH,$p['hp']+45);$p['kits']--;
 }
 foreach(['suit','finish','active'] as $field)$p[$field]=max(0,min(3,(int)($in[$field]??0)));
 $p['charges']??=[2,2];
 $toss=$in['toss']??null;
 if(is_array($toss)&&isset($toss['id'])&&is_string($toss['id'])&&($p['tossId']??null)!==$toss['id']&&$now-($p['tossAt']??0)>.8){
 $kind=empty($toss['kind'])?0:1;
 if($p['charges'][$kind]>0){
 $p['tossId']=$toss['id'];$p['tossAt']=$now;$p['charges'][$kind]--;
 $angle=$kind?$p['yaw']:(float)($toss['yaw']??$p['yaw']);
 $dx=-sin($angle);$dz=-cos($angle);
 $range=$kind?9:max(2,min(25,21+22*(float)($toss['pitch']??0)));
 $len=max(0,clearDistance([$p['x'],($p['base']??0)+1,$p['z']],[$dx,0,$dz],$range)-.4);
 $r['events'][]=['id'=>$id.'-'.$toss['id'],'owner'=>$id,'kind'=>$kind,'at'=>$elapsed,'base'=>$p['base']??0,'sy'=>$p['y'],'yaw'=>$angle,'delay'=>$kind?1.2:8,'sx'=>$p['x'],'sz'=>$p['z'],'x'=>$p['x']+$dx*$len,'z'=>$p['z']+$dz*$len];
 }
 }
 fireShots($r,$id,$in,$now);
 foreach(arena()['items'] as $i=>$item){
 [$x,$z,$kind]=$item;
 if(abs(($item[3]??0)-($p['base']??0))>1)continue;
 if(isset($r['taken'][$i])||hypot($x-$p['x'],$z-$p['z'])>1.65)continue;
 if(clearDistance([$p['x'],($p['base']??0)+.6,$p['z']],[$x-$p['x'],0,$z-$p['z']],1)<1)continue;
 if($kind===0)$p['ammoPacks']++;
 elseif($kind===1&&$p['armor']<50)$p['armor']=50;
 elseif($kind===2&&$p['kits']<5)$p['kits']++;
 else continue;
 $r['taken'][$i]=$id;$p['picked']++;$p['pickup']=['+30 AR / +5 SR','ARMOR','+1 MEDKIT'][$kind];
 }
 }
 if(empty($in['late'])){
 $p['synced']=$now;
 leaveTrail($r,$id,$p,$now);
 }
 flyBullets($r,$now);
 $r['events']??=[];
 foreach($r['events'] as &$event){
 if($event['kind']||isset($event['done'])||$elapsed<$event['at']+($event['delay']??8))continue;
 $event['done']=true;
 $owner=$event['owner'];
 foreach($players as $key=>&$target){
 if(!standing($target)||($owner!==$key&&teammates($players[$owner],$target)))continue;
 $x=$target['x']-$event['x'];$z=$target['z']-$event['z'];
 $dy=($target['base']??0)-($event['base']??0);$distance=hypot(hypot($x,$z),$dy);
 if($distance>=6||clearDistance([$event['x'],($event['base']??0)+.8,$event['z']],[$x,$dy,$z],1)<1)continue;
 $dmg=round(115*(1-$distance/6));$absorbed=min($target['armor'],$dmg);
 if($owner!==$key)$players[$owner]['dealt']=($players[$owner]['dealt']??0)+$absorbed+min($target['hp'],$dmg-$absorbed);
 $target['armor']-=$absorbed;$target['hp']=max(0,$target['hp']-$dmg+$absorbed);$target['hurt']=$now;
 if($owner!==$key)$players[$owner]['hits']++;
 if(!$target['hp']){
 defeat($players,$key,$owner===$key?null:$owner,'NOVA',$now);
 }
 }
 unset($target);
 }
 unset($event);
 $r['events']=array_values(array_filter($r['events'],fn($e)=>$elapsed-$e['at']<($e['kind']?10:9.5)));
 if(isset($r['wave'])){
   releaseWave($r,$elapsed,$radius);
   tickBots($r,$elapsed,$radius,$now);
 }
 $pending=($r['total']??count($players))-count($players);
 $alive=array_filter($players,fn($v)=>$v['hp']>0);
 if(!empty($r['size'])){
 rescues($players,$now,$dt);
 $teams=[];
 foreach($players as $key=>$v)if(standing($v))$teams[$v['team']]=$key;
 foreach($players as &$v)if(!$v['hp'])$v['rank']??=max(2,count($teams)+1+intdiv($pending,$r['size'])-isset($teams[$v['team']]));
 unset($v);
 if(!$pending&&count($teams)<=1){$r['phase']='over';$r['winnerTeam']=array_key_first($teams);$r['winner']=$teams[$r['winnerTeam']]??null;}
 return;
 }
 foreach($players as &$v)if(!$v['hp'])$v['rank']??=max(2,count($alive)+1+$pending);
 if(!$pending&&count($alive)<=1){$r['phase']='over';$r['winner']=array_key_first($alive);}
}
