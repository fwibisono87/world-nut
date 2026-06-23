#!/bin/sh
set -eu

template=/etc/nginx/worldbuilder.conf.template
target=/etc/nginx/conf.d/default.conf

if [ "${NGINX_AUTH_ENABLED:-true}" = "false" ] || [ "${NGINX_AUTH_ENABLED:-true}" = "0" ]; then
  export NGINX_AUTH_DIRECTIVES="# Basic auth disabled"
else
  username="${NGINX_AUTH_USERNAME:-worldbuilder}"
  password="${NGINX_AUTH_PASSWORD:-worldbuilder}"

  htpasswd -bc /etc/nginx/.htpasswd "$username" "$password" >/dev/null
  export NGINX_AUTH_DIRECTIVES='auth_basic "Worldbuilder"; auth_basic_user_file /etc/nginx/.htpasswd;'
fi

envsubst '${NGINX_AUTH_DIRECTIVES}' < "$template" > "$target"
