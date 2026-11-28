-- Las cuentas anteriores a la confirmación por correo siguen pudiendo ingresar.
UPDATE "user" SET "email_verified" = true;
