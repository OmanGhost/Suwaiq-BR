<?php
// Run once with PHP CLI.
// Local XAMPP instance:  php setup.php
// Shared hosting:        php setup.php hosting DATABASE USER [HOST]   (reads the password from standard input)
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
require __DIR__.'/database.php';
function stop($message){fwrite(STDERR,$message."\n");exit(1);}
function createTables($db){
 $db->exec("CREATE TABLE IF NOT EXISTS players (
  id INT AUTO_INCREMENT PRIMARY KEY, nickname VARCHAR(16) UNIQUE NOT NULL,
  token CHAR(64) UNIQUE NOT NULL, seen BIGINT NOT NULL, room CHAR(6) DEFAULT NULL,
  country CHAR(2) NOT NULL DEFAULT '', photo MEDIUMBLOB DEFAULT NULL, photo_version INT UNSIGNED NOT NULL DEFAULT 0
 ) ENGINE=InnoDB");
 $db->exec("CREATE TABLE IF NOT EXISTS friends (
  a INT NOT NULL,b INT NOT NULL,sender INT NOT NULL,accepted BOOLEAN DEFAULT 0,PRIMARY KEY(a,b)
 ) ENGINE=InnoDB");
 $db->exec("CREATE TABLE IF NOT EXISTS rooms (
  code CHAR(6) PRIMARY KEY, state MEDIUMTEXT NOT NULL, touched BIGINT NOT NULL
 ) ENGINE=InnoDB");
}
function saveCredentials($value){
 $path=credentialsPath();
 umask(0077);
 if(!is_dir(dirname($path))&&!mkdir(dirname($path),0700,true))stop('Could not create '.dirname($path));
 if(file_put_contents($path,'<?php return '.var_export($value,true).';')===false)stop('Could not write '.$path);
}
$path=credentialsPath();
if(file_exists($path))stop("Game credentials already exist in $path. Rename that file to run setup again.");
if(!extension_loaded('pdo_mysql'))stop('The pdo_mysql PHP extension is not enabled.');

if(($argv[1]??'')==='hosting'){
 if($argc<4)stop('Usage: php setup.php hosting DATABASE USER [HOST]');
 fwrite(STDERR,"Database password: ");
 $password=rtrim((string)fgets(STDIN),"\r\n");
 fwrite(STDERR,"\n");
 if($password==='')stop('No password given.');
 $config=['host'=>$argv[4]??'localhost','name'=>$argv[2],'user'=>$argv[3],'password'=>$password];
 try{
  $db=openDatabase($config);
  createTables($db);
 }catch(PDOException $e){stop('Database setup failed: '.$e->getMessage());}
 saveCredentials($config);
}else{
 $db=new PDO('mysql:host=127.0.0.1;port=3317','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
 $db->exec("CREATE DATABASE IF NOT EXISTS dustfall CHARACTER SET utf8mb4");
 $db->exec("USE dustfall");
 createTables($db);
 $pw=bin2hex(random_bytes(24));
 $db->exec("CREATE USER 'dustfall_app'@'127.0.0.1' IDENTIFIED BY '$pw'");
 $db->exec("GRANT SELECT,INSERT,UPDATE,DELETE ON dustfall.* TO 'dustfall_app'@'127.0.0.1'");
 saveCredentials($pw);
}
echo "Installed. Credentials saved in $path\n";
