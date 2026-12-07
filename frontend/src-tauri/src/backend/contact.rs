use std::process::Command;

pub const WEBSITE_URL: &str = "https://escapement-audio.co.uk";

pub fn open_in_browser(url: &str) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Refusing to open a page that is not https".to_string());
    }
    Command::new("open")
        .arg(url)
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn open_website() -> Result<(), String> {
    open_in_browser(WEBSITE_URL)
}

#[tauri::command]
pub async fn open_external_url(url: String) -> Result<(), String> {
    open_in_browser(&url)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_website_is_an_https_company_address() {
        assert!(WEBSITE_URL.starts_with("https://"));
        assert!(WEBSITE_URL.ends_with("escapement-audio.co.uk"));
    }

    #[test]
    fn an_external_url_is_refused_unless_it_is_https() {
        for url in [
            "http://escapement-audio.co.uk",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "escapement-audio.co.uk",
        ] {
            assert!(
                open_in_browser(url).is_err(),
                "{url} should not be openable"
            );
        }
    }
}
