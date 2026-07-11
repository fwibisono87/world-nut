#!/bin/sh
set -eu

template=/etc/nginx/worldbuilder.conf.template
target=/etc/nginx/conf.d/default.conf

if [ "${NGINX_AUTH_ENABLED:-true}" = "false" ] || [ "${NGINX_AUTH_ENABLED:-true}" = "0" ]; then
  export NGINX_AUTH_DIRECTIVES="# Basic auth disabled"
else
  username="${NGINX_AUTH_USERNAME:-}"
  password="${NGINX_AUTH_PASSWORD:-}"
  if [ -z "$username" ] || [ -z "$password" ]; then
    echo "ERROR: nginx auth is enabled; set NGINX_AUTH_USERNAME and NGINX_AUTH_PASSWORD." >&2
    exit 1
  fi
  if [ "$username" = "worldbuilder" ] || [ "$password" = "worldbuilder" ] || [ "$password" = "change-me" ]; then
    echo "ERROR: replace the example nginx credentials before starting." >&2
    exit 1
  fi

  htpasswd -bc /etc/nginx/.htpasswd "$username" "$password" >/dev/null
  export NGINX_AUTH_DIRECTIVES='auth_basic "Worldbuilder"; auth_basic_user_file /etc/nginx/.htpasswd;'
fi

envsubst '${NGINX_AUTH_DIRECTIVES}' < "$template" > "$target"
