<?php
declare(strict_types=1);
ini_set('display_errors','0');
header('Content-Type: application/json');
header('Cache-Control: no-store');
// The game asks for compression in the request body, because hosting proxies can drop Accept-Encoding.
function send($payload){
 $body=json_encode($payload,JSON_THROW_ON_ERROR);
 if(!empty($GLOBALS['in']['gz'])&&strlen($body)>600&&function_exists('gzencode')&&!ini_get('zlib.output_compression')){
 header('Content-Encoding: gzip');
 $body=gzencode($body,1);
 }
 echo $body;exit;
}
function fail($msg){global $db;if(isset($db)&&$db->inTransaction())$db->rollBack();send(['error'=>$msg]);}
function query($sql,...$args){global $db;$s=$db->prepare($sql);$s->execute($args);return $s;}
set_exception_handler(function($e){error_log($e->getMessage());fail('Game server unavailable. Check the database and retry.');});
if($_SERVER['REQUEST_METHOD']!=='POST'||($_SERVER['HTTP_X_DUSTFALL']??'')!=='1'||($_SERVER['CONTENT_LENGTH']??0)>140000)fail('Invalid request');
$in=json_decode(file_get_contents('php://input'),true);
$action=$in['action']??'';
if($action!=='profile'&&($_SERVER['CONTENT_LENGTH']??0)>(empty($in['voice'])?4096:40000))fail('Invalid request');
$now=microtime(true);
require __DIR__.'/database.php';
$db=gameDatabase();
$me=query('SELECT id,nickname,room FROM players WHERE token=?',hash('sha256',$_COOKIE['dustfall']??''))->fetch();
if(!$me){
 if($action==='rejoin')send(['left'=>true]);
 if($action!=='home')fail('Reopen Online to connect.');
 $token=bin2hex(random_bytes(32));
 $name='Scout_'.strtoupper(bin2hex(random_bytes(3)));
 query('INSERT INTO players(nickname,token,seen) VALUES(?,?,?)',$name,hash('sha256',$token),time());
 $me=['id'=>(int)$db->lastInsertId(),'nickname'=>$name,'room'=>null];
 setcookie('dustfall',$token,['expires'=>time()+31536000,'httponly'=>true,'samesite'=>'Strict','path'=>dirname($_SERVER['SCRIPT_NAME'])]);
}
$id=(int)$me['id'];
$code=$me['room'];
// Invitations belong to the waiting room, so ending the room invalidates them.
function activeInvite($room,$sender,$recipient,$now){
 return ($room['phase']??'')==='waiting'
   && count($room['players'])<8
   && ($room['players'][$sender]['seen']??0)>$now-30
   && ($room['invites'][$sender][$recipient]??0)>$now;
}
function home(){
 global $id,$in;
 $me=query('SELECT id,nickname,room,country,photo_version FROM players WHERE id=?',$id)->fetch();
 if(($in['photoKey']??'')!==$id.':'.$me['photo_version']){
   $data=query('SELECT photo FROM players WHERE id=?',$id)->fetchColumn();
   $me['photo']=$data ? 'data:image/jpeg;base64,'.base64_encode($data) : null;
 }
 $me['friends']=query('SELECT p.id,p.nickname,f.accepted,f.sender,p.seen>? AS online,IF(f.accepted AND p.seen>? AND r.state LIKE ?,p.room,NULL) AS room FROM friends f JOIN players p ON p.id=IF(f.a=?,f.b,f.a) LEFT JOIN rooms r ON r.code=p.room WHERE f.a=? OR f.b=? ORDER BY online DESC,p.nickname',time()-12,time()-12,'%"phase":"waiting"%',$id,$id,$id)->fetchAll();
 // Load only small waiting snapshots, never active match data.
 $waiting=[];
 foreach($me['friends'] as &$friend){
   $code=$friend['room'];
   if(!$code)continue;
   if(!isset($waiting[$code])){
     $raw=query("SELECT state FROM rooms WHERE code=? AND state LIKE ?", $code,'%"phase":"waiting"%')->fetchColumn();
     $waiting[$code]=$raw?json_decode($raw,true):[];
   }
   $room=$waiting[$code];
   if(empty($room['players'][$friend['id']])||count($room['players'])>=($room['limit']??8))$friend['room']=null;
   elseif(!$me['room'] && activeInvite($room,$friend['id'],$id,microtime(true)))$friend['invited']=true;
 }
 send($me);
}
if($action!=='sync')query('UPDATE players SET seen=? WHERE id=?',time(),$id);
if($action==='home'){
 if(random_int(1,80)===1)query('DELETE FROM rooms WHERE touched<?',time()-3600);
 home();
}
if($action==='profile'){
 $name=trim((string)($in['name']??''));
 $country=$in['country']??'';
 if(!preg_match('/^[A-Za-z0-9_]{3,16}$/D',$name))fail('Use 3 to 16 letters, numbers or underscores.');
 if($code&&$name!==$me['nickname'])fail('Leave the room before changing your name.');
 if(!is_string($country)||($country!==''&&!preg_match('/^[a-z]{2}$/D',$country)))fail('Choose a country from the list.');
 $sql='UPDATE players SET nickname=?,country=?';
 $args=[$name,$country];
 if(array_key_exists('photo',$in)){
   $photo=null;
   if($in['photo']!==null){
     if(!is_string($in['photo']))fail('Invalid photo.');
     $bytes=base64_decode($in['photo'],true);
     $info=$bytes?@getimagesizefromstring($bytes):false;
     if(!$info||$info[2]!==IMAGETYPE_JPEG||$info[0]!==256||$info[1]!==256)fail('Invalid photo.');
     $image=@imagecreatefromstring($bytes);
     if(!$image)fail('Photo could not be decoded.');
     ob_start();imagejpeg($image,null,89);$photo=ob_get_clean();
   }
   $sql.=',photo=?,photo_version=photo_version+1';$args[]=$photo;
 }
 $args[]=$id;
 try{query($sql.' WHERE id=?',...$args);}
 catch(PDOException $e){if(($e->errorInfo[1]??0)===1062)fail('That name is taken. Try another.');throw $e;}
 home();
}
if($action==='friend'){
 $name=trim((string)($in['name']??''));
 $byId=preg_match('/^DF-([0-9]{1,10})$/iD',$name,$number);
 if(!$byId&&!preg_match('/^[A-Za-z0-9_]{3,16}$/D',$name))fail('Enter a valid name or player ID.');
 $other=$byId?(int)query('SELECT id FROM players WHERE id=?',(int)$number[1])->fetchColumn():(int)query('SELECT id FROM players WHERE nickname=?',$name)->fetchColumn();
 if(!$other||$other===$id)fail('Enter another player name or ID.');
 query('INSERT IGNORE INTO friends(a,b,sender) VALUES(?,?,?)',min($id,$other),max($id,$other),$id);
 home();
}
if(in_array($action,['accept','remove'],true)){
 $other=(int)($in['id']??0);
 $a=min($id,$other);$b=max($id,$other);
 if($action==='accept')query('UPDATE friends SET accepted=1 WHERE a=? AND b=? AND sender<>?',$a,$b,$id);
 else query('DELETE FROM friends WHERE a=? AND b=?',$a,$b);
 home();
}
// Details of one player, only for friends, pending requests and people in the same room.
if($action==='card'){
 $other=(int)($in['id']??0);
 $p=query('SELECT id,nickname,room,country,photo_version,seen>? AS online FROM players WHERE id=?',time()-12,$other)->fetch();
 $link=$p?query('SELECT sender,accepted FROM friends WHERE a=? AND b=?',min($id,$other),max($id,$other))->fetch():false;
 if(!$p||($other!==$id&&!$link&&(!$code||$p['room']!==$code)))fail('Details are only shown to friends and room members.');
 $card=['me'=>$id,'id'=>(int)$p['id'],'nickname'=>$p['nickname'],'country'=>$p['country'],'photo_version'=>(int)$p['photo_version'],'online'=>(bool)$p['online'],
  'friend'=>!$link?'no':($link['accepted']?'yes':((int)$link['sender']===$id?'sent':'asked'))];
 if(($in['photo']??null)!==$card['photo_version']){
   $data=query('SELECT photo FROM players WHERE id=?',$other)->fetchColumn();
   $card['photo']=$data?'data:image/jpeg;base64,'.base64_encode($data):null;
 }
 send($card);
}
// Servers that help two devices find each other for voice chat. dustfall-db/voice.php can return your own list.
if($action==='ice'){
 $file=dirname(credentialsPath()).'/voice.php';
 $list=is_file($file)?require $file:null;
 send(['ice'=>is_array($list)?$list:[['urls'=>'stun:stun.l.google.com:19302']]]);
}
require __DIR__.'/match.php';
// Voice setup messages wait here until their recipient confirms them. Sound never passes through the server.
function voiceMail(&$r,$id,$in,$now){
 $p=&$r['players'][$id];$mail=&$r['mail'];$mail??=[];
 foreach($mail as $to=>$list){
   $list=array_values(array_filter($list,fn($m)=>$now-$m['at']<30&&isset($r['players'][$to])));
   if($list)$mail[$to]=$list;else unset($mail[$to]);
 }
 $voice=$in['voice']??null;
 if(!is_array($voice))return;
 if(!empty($voice['off'])){unset($p['voice'],$mail[$id]);return;}
 $s=$voice['s']??null;
 if(!is_string($s)||!preg_match('/^[a-z0-9]{6,40}$/D',$s))return;
 $done=($p['voice']['s']??null)===$s?$p['voice']['g']:0;
 $ack=(int)($voice['ack']??0);
 if(isset($mail[$id])){
   $mail[$id]=array_values(array_filter($mail[$id],fn($m)=>$m['i']>$ack));
   if(!$mail[$id])unset($mail[$id]);
 }
 foreach(array_slice(is_array($voice['out']??null)?$voice['out']:[],0,4) as $m){
   if(!is_array($m))continue;
   $n=(int)($m['n']??0);$to=(int)($m['to']??0);$d=$m['d']??null;
   if($n<=$done)continue;
   $done=$n;
   if($to<=0||$to===$id||!isset($r['players'][$to])||!is_string($d)||strlen($d)>8000||count($mail[$to]??[])>=16)continue;
   $r['mailSeq']=($r['mailSeq']??0)+1;
   $mail[$to][]=['i'=>$r['mailSeq'],'from'=>$id,'at'=>$now,'d'=>$d];
 }
 $p['voice']=['s'=>$s,'m'=>empty($voice['m'])?0:1,'g'=>$done];
}
$db->beginTransaction();
$code=query('SELECT room FROM players WHERE id=? FOR UPDATE',$id)->fetchColumn();
$sending=$action==='invite';
$joining=$action==='join'||$action==='acceptInvite';
$creating=$action==='create'||($sending&&!$code);
$declining=$action==='declineInvite';
$other=(int)($in['id']??0);
if($sending||$action==='acceptInvite'||$declining){
 if(!query('SELECT accepted FROM friends WHERE a=? AND b=?',min($id,$other),max($id,$other))->fetchColumn())fail('Only friends can exchange invitations.');
}
if($creating||$joining||$declining){
 if($code)fail('Leave your current room first.');
 if($creating){
 $code=strtoupper(bin2hex(random_bytes(3)));
 $format=in_array($in['format']??'', ['2','3','4','squad'],true)?$in['format']:'solo';
 $cap=$format==='squad'?4:(int)$format;
 query('INSERT INTO rooms VALUES(?,?,?)',$code,json_encode(['phase'=>'waiting','format'=>$format,'size'=>$cap,'limit'=>$cap?2*$cap:8,'map'=>(($in['map']??'')==='erangle'?'erangle':'canyon'),'host'=>$id,'players'=>[]]),time());
 }else $code=strtoupper(trim($in['code']??''));
 if(!preg_match('/^[A-F0-9]{6}$/D',$code))fail('Enter a six-character code.');
}
$raw=$code?query('SELECT state FROM rooms WHERE code=? FOR UPDATE',$code)->fetchColumn():false;
// Read the clock after waiting for the room, so each saved state is later than the one before.
$now=microtime(true);
if(!$raw){
 if($joining||$declining)fail('Room not found.');
 query('UPDATE players SET room=NULL WHERE id=?',$id);$db->commit();send(['left'=>true]);
}
$r=json_decode($raw,true);
$players=&$r['players'];
// Only reconnect the original browser profile to the exact round it saved.
if($action==='rejoin'||isset($in['round'])){
 if(($in['code']??null)!==$code||!isset($r['start'])||
    abs((float)($in['round']??0)-$r['start'])>.001){
   $db->rollBack();send(['left'=>true]);
 }
}
if($r['phase']==='playing'&&isset($players[$id])&&$now-$players[$id]['seen']>REJOIN_SECONDS){
 $players[$id]['hp']=0;
 $players[$id]['death']??=['by'=>null,'cause'=>'DISCONNECTED','at'=>$now];
 $action='leave';
}
if($action==='rejoin'&&($r['phase']!=='playing'||empty($players[$id]['hp'])))$action='leave';
if($r['phase']==='waiting'){
 foreach($players as $key=>$p)if($now-$p['seen']>30)unset($players[$key]);
 if(!isset($players[$r['host']]))$r['host']=array_key_first($players)??$id;
}
if($action==='acceptInvite'||$declining){
 if(!activeInvite($r,$other,$id,$now))fail('Invitation expired.');
 unset($r['invites'][$other][$id]);
 if($declining){
   query('UPDATE rooms SET state=? WHERE code=?',json_encode($r,JSON_THROW_ON_ERROR),$code);
   $db->commit();
   home();
 }
}
if($joining||$creating){
 if($r['phase']!=='waiting'||count($players)>=($r['limit']??8))fail('This room has started or is full.');
 foreach(array_keys($r['invites']??[]) as $sender)unset($r['invites'][$sender][$id]);
 $team=0;
 if(!empty($r['size']))$team=count(array_filter($players,fn($a)=>$a['team']===1))<$r['size']?1:2;
 $players[$id]=['name'=>$me['nickname'],'seen'=>$now,'team'=>$team];
 query('UPDATE players SET room=? WHERE id=?',$code,$id);
}
$left=$action==='leave'||!isset($players[$id]);
if($left){
 unset($r['invites'][$id],$r['mail'][$id],$players[$id]['voice']);
 if($r['phase']==='waiting')unset($players[$id]);
 elseif(!empty($players[$id]['hp'])&&$r['phase']==='playing'){
 $players[$id]['hp']=0;$players[$id]['death']=['by'=>null,'cause'=>'LEFT','at'=>$now];
 }
 if($r['host']===$id)$r['host']=array_key_first($players);
 query('UPDATE players SET room=NULL WHERE id=?',$id);
}else{
 $players[$id]['seen']=$now;
 voiceMail($r,$id,$in,$now);
 if($action==='swap'&&$r['phase']==='waiting'&&!empty($r['size'])){
 $dest=3-$players[$id]['team'];
 if(count(array_filter($players,fn($a)=>$a['team']===$dest))>=$r['size'])fail('Team is full.');
 $players[$id]['team']=$dest;
 }
 if($sending){
   if($r['phase']!=='waiting'||count($players)>=($r['limit']??8))fail('This room has started or is full.');
   if(!query('SELECT id FROM players WHERE id=? AND room IS NULL AND seen>?',$other,time()-12)->fetchColumn())fail('Friend is unavailable.');
   $r['invites'][$id][$other]=$now+60;
 }
 if($action==='cancelInvite')unset($r['invites'][$id][$other]);
 if($action==='launch'&&$r['phase']==='waiting'){
 if($r['host']!==$id||count($players)<2)fail('The host needs at least two players.');
 unset($r['invites']);
 beginRound($r,$now);
 }
 if($r['phase']==='playing')advanceRound($r,$id,$in,$now);
}
if($action==='rejoin'&&($r['phase']!=='playing'||empty($players[$id]['hp']))){
 query('UPDATE players SET room=NULL WHERE id=?',$id);
 $left=true;
}
if(isset($r['invites'])){
 foreach($r['invites'] as $sender=>$sent){
   foreach($sent as $recipient=>$expires){
     if(!activeInvite($r,$sender,$recipient,$now))unset($r['invites'][$sender][$recipient]);
   }
   if(empty($r['invites'][$sender]))unset($r['invites'][$sender]);
 }
}
if($players)query('UPDATE rooms SET state=?,touched=? WHERE code=?',json_encode($r,JSON_THROW_ON_ERROR),time(),$code);
else query('DELETE FROM rooms WHERE code=?',$code);
$db->commit();
$r['sentInvites']=array_keys($r['invites'][$id]??[]);
$mail=$r['mail'][$id]??[];
unset($r['invites'],$r['bullets'],$r['trail'],$r['mail'],$r['mailSeq']);
if($mail&&!$left)$r['mail']=$mail;
send($left?['left'=>true]:$r+['code'=>$code,'now'=>$now,'id'=>$id]);
