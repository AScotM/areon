.PHONY: test serve lint

test:
	node --test tests/*.test.js

lint:
	node --check assets/astronomy.js
	node --check assets/dashboard.js
	php -l index.php

serve:
	php -S 127.0.0.1:8080
