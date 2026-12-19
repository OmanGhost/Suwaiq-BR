<?php
// Connection details live outside the web root, in dustfall-db/game.php two folders above the game.
// That file returns either the local XAMPP password or an array written by "php setup.php hosting".
function credentialsPath(){return dirname(__DIR__,2).'/dustfall-db/game.php';}
function openDatabase($c){
 $dsn='mysql:host='.$c['host'].(empty($c['port'])?'':';port='.$c['port']).';dbname='.$c['name'].';charset=utf8mb4';
 return new PDO($dsn,$c['user'],$c['password'],
  [PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,PDO::ATTR_EMULATE_PREPARES=>false]);
}
function gameDatabase(){
 if(!is_file(credentialsPath()))throw new RuntimeException('Missing '.credentialsPath().'. Run php setup.php first.');
 $c=require credentialsPath();
 if(is_string($c))$c=['host'=>'127.0.0.1','port'=>3317,'name'=>'dustfall','user'=>'dustfall_app','password'=>$c];
 return openDatabase($c);
}
