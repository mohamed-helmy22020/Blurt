use std::collections::HashMap;
use std::sync::Mutex;

pub trait Platform {
    fn name(&self) -> &'static str;
    fn get_secret(&self, service: &str, account: &str) -> Option<String>;
    fn set_secret(&self, service: &str, account: &str, value: &str) -> Result<(), String>;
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
}
