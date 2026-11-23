use std::collections::HashMap;
use std::env;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

#[cfg(unix)]
use std::os::unix::fs::PermissionsExt;

pub trait Platform {
    fn name(&self) -> &'static str;
    fn get_secret(&self, service: &str, account: &str) -> Option<String>;
    fn set_secret(&self, service: &str, account: &str, value: &str) -> Result<(), String>;

    // Quick-capture OS integration seams (default no-ops for fakes/tests).
    fn register_global_hotkey(&self, _shortcut: &str) -> Result<(), String> {
        Ok(())
    }
    fn restore_previous_focus(&self) -> Result<(), String> {
        Ok(())
    }
    fn set_autostart(&self, _enabled: bool) -> Result<(), String> {
        Ok(())
    }
}

pub struct FakePlatform {
    secrets: Mutex<HashMap<(String, String), String>>,
}

impl FakePlatform {
    pub fn new() -> Self {
        Self {
            secrets: Mutex::new(HashMap::new()),
        }
    }
}

impl Default for FakePlatform {
    fn default() -> Self {
        Self::new()
    }
}

impl Platform for FakePlatform {
    fn name(&self) -> &'static str {
        "fake"
    }

    fn get_secret(&self, service: &str, account: &str) -> Option<String> {
        self.secrets
            .lock()
            .ok()
            .and_then(|m| m.get(&(service.to_string(), account.to_string())).cloned())
    }

    fn set_secret(&self, service: &str, account: &str, value: &str) -> Result<(), String> {
        if let Ok(mut m) = self.secrets.lock() {
            m.insert(
                (service.to_string(), account.to_string()),
                value.to_string(),
            );
            Ok(())
        } else {
            Err("lock poisoned".to_string())
        }
    }
}

pub struct FilePlatform;

impl FilePlatform {
    pub fn new() -> Self {
        Self
    }

    fn config_dir() -> PathBuf {
        if let Ok(xdg) = env::var("XDG_CONFIG_HOME") {
            if !xdg.is_empty() {
                return PathBuf::from(xdg).join("blurt");
            }
        }
        if let Ok(home) = env::var("HOME") {
            return PathBuf::from(home).join(".config").join("blurt");
        }
        PathBuf::from(".config").join("blurt")
    }

    fn secret_path(service: &str, account: &str) -> PathBuf {
        Self::config_dir().join(format!("{}.{}.secret", service, account))
    }
}

impl Default for FilePlatform {
    fn default() -> Self {
        Self::new()
    }
}

impl Platform for FilePlatform {
    fn name(&self) -> &'static str {
        "file"
    }

    fn get_secret(&self, service: &str, account: &str) -> Option<String> {
        fs::read_to_string(Self::secret_path(service, account)).ok()
    }

    fn set_secret(&self, service: &str, account: &str, value: &str) -> Result<(), String> {
        let path = Self::secret_path(service, account);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        fs::write(&path, value).map_err(|e| e.to_string())?;
        #[cfg(unix)]
        {
            let mut perms = fs::metadata(&path)
                .map_err(|e| e.to_string())?
                .permissions();
            perms.set_mode(0o600);
            fs::set_permissions(&path, perms).map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fake_platform_name() {
        assert_eq!(FakePlatform::new().name(), "fake");
    }

    #[test]
    fn fake_platform_keychain_round_trip() {
        let p = FakePlatform::new();
        p.set_secret("blurt", "db-key", "secret-value").unwrap();
        assert_eq!(
            p.get_secret("blurt", "db-key"),
            Some("secret-value".to_string())
        );
    }

    #[test]
    fn fake_platform_quick_capture_seams_are_noop_ok() {
        let p = FakePlatform::new();
        assert!(p.register_global_hotkey("Super+Shift+Space").is_ok());
        assert!(p.restore_previous_focus().is_ok());
        assert!(p.set_autostart(true).is_ok());
    }
}
