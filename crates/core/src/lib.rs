pub trait Platform {
    fn name(&self) -> &'static str;
}

pub struct FakePlatform;

impl Platform for FakePlatform {
    fn name(&self) -> &'static str {
        "fake"
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fake_platform_name() {
        assert_eq!(FakePlatform.name(), "fake");
    }
}
