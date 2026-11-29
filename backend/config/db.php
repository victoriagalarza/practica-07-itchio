<?php
class DB {
    private static $pdo = null;

    public static function getConnection() {
        if (self::$pdo === null) {
            // Datos por defecto (XAMPP en casa). Si existe config/db.local.php, sus datos reemplazan a estos.
            $cfg = ['host' => '127.0.0.1', 'db' => 'practica05_bioinformatica', 'user' => 'root', 'pass' => ''];
            $local = __DIR__ . '/db.local.php';
            if (file_exists($local)) {
                $cfg = array_merge($cfg, require $local);
            }
            try {
                $dsn = "mysql:host={$cfg['host']};dbname={$cfg['db']};charset=utf8mb4";
                self::$pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false   // sentencias preparadas reales (anti SQL injection)
                ]);
            } catch (PDOException $e) {
                error_log('Conexión a la BD: ' . $e->getMessage());   // detalle solo en el log del servidor
                http_response_code(500);
                header('Content-Type: application/json');
                echo json_encode(['error' => 'No se pudo conectar a la base de datos']);
                exit();
            }
        }
        return self::$pdo;
    }
}
