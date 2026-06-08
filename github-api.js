/**
 * GitHub API Helper for Serverless E-Commerce Administration
 * Highly secure, runs client-side, committing straight to your GitHub repository.
 */
export class GitHubAPI {
  constructor(token, owner, repo, branch = 'main') {
    this.token = token;
    this.owner = owner;
    this.repo = repo;
    this.branch = branch;
    this.headers = {
      'Authorization': `token ${token}`,
      'Accept': 'application/vnd.github.v3+json',
      'Content-Type': 'application/json'
    };
  }

  /**
   * Helper to perform fetch requests
   */
  async request(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: { ...this.headers, ...options.headers }
    });
    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.message || `GitHub API returned HTTP ${response.status}`);
    }
    return response.json();
  }

  /**
   * Get metadata of a file, including its current SHA and decoded content
   */
  async getFile(path) {
    const url = `https://api.github.com/repos/${this.owner}/${this.repo}/contents/${path}?ref=${this.branch}`;
    try {
      const data = await this.request(url, { method: 'GET' });
      // Content is base64 encoded by GitHub API, decode it
      const content = data.content ? decodeURIComponent(escape(atob(data.content.replace(/\s/g, '')))) : '';
      return {
        sha: data.sha,
        content: content,
        rawUrl: `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${this.branch}/${path}`
      };
    } catch (error) {
      // If file doesn't exist yet, return null so we can create it
      if (error.message.includes('Not Found') || error.message.includes('404')) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Write content to a file. Handles both creating and updating (requires current SHA).
   * @param {string} path File path in the repo
   * @param {string} content Raw text content
   * @param {string} commitMessage Commit message
   * @param {string} [sha] Current SHA if updating an existing file
   */
  async writeFile(path, content, commitMessage, sha = null) {
    const url = `https://api.github.com/repos/${this.owner}/${this.repo}/contents/${path}`;
    
    // Fallback: if we update but don't have SHA, try to fetch it first
    let fileSha = sha;
    if (!fileSha) {
      const existing = await this.getFile(path);
      if (existing) {
        fileSha = existing.sha;
      }
    }

    // Modern JS base64 encoding that supports UTF-8
    const bytes = new TextEncoder().encode(content);
    const binString = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
    const base64Content = btoa(binString);

    const body = {
      message: commitMessage,
      content: base64Content,
      branch: this.branch
    };

    if (fileSha) {
      body.sha = fileSha;
    }

    return this.request(url, {
      method: 'PUT',
      body: JSON.stringify(body)
    });
  }

  /**
   * Upload an image file to the workspace
   * @param {File} file File object from input tag
   * @param {string} folder Destination folder path (eg: 'images/products')
   * @returns {Promise<string>} Public URL of the uploaded image
   */
  async uploadImage(file, folder = 'images/products') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          // Get base64 string without data Url prefix
          const base64Content = reader.result.split(',')[1];
          const cleanName = file.name.toLowerCase()
            .replace(/[^a-z0-9.-]/g, '_')
            .replace(/_+/g, '_');
          const timestamp = Date.now();
          const targetPath = `${folder}/${timestamp}_${cleanName}`;
          
          const url = `https://api.github.com/repos/${this.owner}/${this.repo}/contents/${targetPath}`;
          const body = {
            message: `Upload image: ${file.name}`,
            content: base64Content,
            branch: this.branch
          };

          await this.request(url, {
            method: 'PUT',
            body: JSON.stringify(body)
          });

          // Return the static raw.githubusercontent URL
          // It's the most reliable way to link static resources from github pages
          const publicUrl = `https://raw.githubusercontent.com/${this.owner}/${this.repo}/${this.branch}/${targetPath}`;
          resolve(publicUrl);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(file);
    });
  }
}
