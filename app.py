import os
import requests
import json
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

CACHE_FILE = 'release_notes_cache.json'

def fetch_and_parse_feed():
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, headers={'User-Agent': 'Mozilla/5.0'})
    response.raise_for_status()
    
    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    # Generate unique IDs for each update block so the frontend can reference them
    update_id_counter = 1
    
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns).text
        updated = entry.find('atom:updated', ns).text
        link_elem = entry.find('atom:link[@rel="alternate"]', ns)
        link = link_elem.attrib['href'] if link_elem is not None else ''
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ''
        
        soup = BeautifulSoup(content_html, 'html.parser')
        
        # Parse update segments grouped by <h3> tag
        updates = []
        current_type = None
        current_elements = []
        
        for child in soup.contents:
            if child.name == 'h3':
                if current_type is not None:
                    html_snippet = "".join(str(e) for e in current_elements)
                    text_snippet = BeautifulSoup(html_snippet, 'html.parser').get_text(separator=' ', strip=True)
                    updates.append({
                        'id': f"update-{update_id_counter}",
                        'type': current_type,
                        'html': html_snippet,
                        'text': text_snippet
                    })
                    update_id_counter += 1
                current_type = child.get_text(strip=True)
                current_elements = []
            else:
                if child.name is not None or str(child).strip():
                    current_elements.append(child)
                    
        if current_type is not None:
            html_snippet = "".join(str(e) for e in current_elements)
            text_snippet = BeautifulSoup(html_snippet, 'html.parser').get_text(separator=' ', strip=True)
            updates.append({
                'id': f"update-{update_id_counter}",
                'type': current_type,
                'html': html_snippet,
                'text': text_snippet
            })
            update_id_counter += 1
            
        entries.append({
            'date': title,
            'updated': updated,
            'link': link,
            'updates': updates
        })
        
    return entries

def get_release_notes(force_refresh=False):
    if not force_refresh and os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            pass
            
    # Fetch fresh
    try:
        entries = fetch_and_parse_feed()
        with open(CACHE_FILE, 'w', encoding='utf-8') as f:
            json.dump(entries, f, ensure_ascii=False, indent=2)
        return entries
    except Exception as e:
        # If fetch fails but cache exists, fallback to cache
        if os.path.exists(CACHE_FILE):
            with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def api_release_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data = get_release_notes(force_refresh=force_refresh)
        return jsonify({
            'status': 'success',
            'data': data
        })
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

if __name__ == '__main__':
    # Run locally on 5000
    app.run(debug=True, port=5000)
