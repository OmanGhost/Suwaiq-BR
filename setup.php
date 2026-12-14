<?php
// Run with PHP CLI once, against a fresh local XAMPP game instance.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$path=dirname(__DIR__,2).'/dustfall-db/game.php';
if(file_exists($path))exit("Game credentials already exist.\n");
$db=new PDO('mysql:host=127.0.0.1;port=3317','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$db->exec("CREATE DATABASE IF NOT EXISTS dustfall CHARACTER SET utf8mb4");
$db->exec("USE dustfall");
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
$pw=bin2hex(random_bytes(24));
$db->exec("CREATE USER 'dustfall_app'@'127.0.0.1' IDENTIFIED BY '$pw'");
$db->exec("GRANT SELECT,INSERT,UPDATE,DELETE ON dustfall.* TO 'dustfall_app'@'127.0.0.1'");
file_put_contents($path,"<?php return '$pw';");
echo "Installed\n";
