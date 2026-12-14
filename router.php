<?php
// Development server restricted to local clients and public game assets.
$client=$_SERVER['REMOTE_ADDR'];
$server=$_SERVER['SERVER_NAME'];
$host=explode(':',$_SERVER['HTTP_HOST'])[0];
$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
if(!in_array($host,['127.0.0.1','localhost',$server],true)||
   ($client!=='127.0.0.1'&&array_slice(explode('.',$client),0,3)!==array_slice(explode('.',$server),0,3))||
   !preg_match('~^/(?:index\.html|api\.php|[a-z0-9-]+\.(?:css|js|svg|woff2|png|webmanifest))?$~D',$path)){
 http_response_code(404);exit;
}
return false;
