<?php
// Add optional profile fields on existing installations without modifying existing identity records.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$connection=new PDO('mysql:host=127.0.0.1;port=3317;dbname=dustfall','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$connection->exec("ALTER TABLE players
 ADD COLUMN IF NOT EXISTS country CHAR(2) NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS photo MEDIUMBLOB DEFAULT NULL,
 ADD COLUMN IF NOT EXISTS photo_version INT UNSIGNED NOT NULL DEFAULT 0");
