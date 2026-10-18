import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import { test } from "node:test";
import { createServer } from "vite";

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
const { parseRequestCode } = await server.ssrLoadModule("/src/utils/requests/requestCodeParser.ts");
await server.close();

const testCases = [
  {
    index: 1,
    title: "curl GET with Accept header",
    code: `curl -X GET "https://jsonplaceholder.typicode.com/users/1" \\
  -H "Accept: application/json"`,
    expected: {
      method: "GET",
      url: "https://jsonplaceholder.typicode.com/users/1",
      headers: { Accept: "application/json" },
      body: "",
      language: "Shell · cURL"
    }
  },
  {
    index: 2,
    title: "fetch GET with query and custom header",
    code: `fetch('https://httpbin.org/get?origem=testador_api&versao=1.0', {
  method: 'GET',
  headers: {
    'X-Custom-Header': 'MeuTestadorAPI'
  }
})
.then(response => response.json())
.then(data => console.log(data))
.catch(error => console.error('Erro:', error));`,
    expected: {
      method: "GET",
      url: "https://httpbin.org/get?origem=testador_api&versao=1.0",
      headers: { "X-Custom-Header": "MeuTestadorAPI" },
      body: "",
      language: "JavaScript · Fetch"
    }
  },
  {
    index: 3,
    title: "Python requests GET with url variable",
    code: `import requests

url = "https://catfact.ninja/fact"
response = requests.get(url)

print("Status Code:", response.status_code)
print("Resposta:", response.json())`,
    expected: {
      method: "GET",
      url: "https://catfact.ninja/fact",
      headers: {},
      body: "",
      language: "Python · Requests"
    }
  },
  {
    index: 4,
    title: "Axios POST with JSON payload object and header",
    code: `const axios = require('axios');

axios.post('https://jsonplaceholder.typicode.com/posts', {
    title: 'Teste de API',
    body: 'Este é o corpo da postagem enviada pelo testador.',
    userId: 42
  }, {
    headers: { 'Content-Type': 'application/json; charset=UTF-8' }
  })
  .then(response => console.log('Criado com sucesso:', response.data))
  .catch(error => console.error('Erro:', error));`,
    expected: {
      method: "POST",
      url: "https://jsonplaceholder.typicode.com/posts",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      bodySnippet: "Este é o corpo da postagem",
      language: "Node.js · Axios"
    }
  },
  {
    index: 5,
    title: "PHP cURL POST with http_build_query",
    code: `<?php
$ch = curl_init('https://httpbin.org/post');
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query([
    'usuario' => 'lucas',
    'acao' => 'teste_formulario'
]));

$response = curl_exec($ch);
curl_close($ch);
echo $response;
?>`,
    expected: {
      method: "POST",
      url: "https://httpbin.org/post",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "usuario=lucas&acao=teste_formulario",
      language: "PHP · cURL"
    }
  },
  {
    index: 6,
    title: "Python requests POST with json=payload",
    code: `import requests

payload = {
    "email": "eve.holt@reqres.in",
    "password": "password123"
}
response = requests.post("https://reqres.in/api/register", json=payload)
print(response.status_code, response.json())`,
    expected: {
      method: "POST",
      url: "https://reqres.in/api/register",
      headers: { "Content-Type": "application/json" },
      bodySnippet: "eve.holt@reqres.in",
      language: "Python · Requests"
    }
  },
  {
    index: 7,
    title: "curl PUT with -d JSON",
    code: `curl -X PUT "https://jsonplaceholder.typicode.com/posts/1" \\
  -H "Content-Type: application/json; charset=UTF-8" \\
  -d '{"id": 1, "title": "Título Atualizado Total", "body": "Conteúdo completamente reescrito.", "userId": 1}'`,
    expected: {
      method: "PUT",
      url: "https://jsonplaceholder.typicode.com/posts/1",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      bodySnippet: "Título Atualizado Total",
      language: "Shell · cURL"
    }
  },
  {
    index: 8,
    title: "fetch PUT with JSON.stringify body",
    code: `fetch('https://reqres.in/api/users/2', {
  method: 'PUT',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'Lucas Carvalho',
    job: 'Software Developer'
  })
})
.then(response => response.json())
.then(data => console.log(data));`,
    expected: {
      method: "PUT",
      url: "https://reqres.in/api/users/2",
      headers: { "Content-Type": "application/json" },
      bodySnippet: "Lucas Carvalho",
      language: "JavaScript · Fetch"
    }
  },
  {
    index: 9,
    title: "Python requests PATCH with json=payload",
    code: `import requests

url = "https://jsonplaceholder.typicode.com/posts/1"
payload = {"title": "Apenas o Título Modificado via PATCH"}

response = requests.patch(url, json=payload)
print(response.status_code, response.json())`,
    expected: {
      method: "PATCH",
      url: "https://jsonplaceholder.typicode.com/posts/1",
      headers: { "Content-Type": "application/json" },
      bodySnippet: "Apenas o Título Modificado via PATCH",
      language: "Python · Requests"
    }
  },
  {
    index: 10,
    title: "curl PATCH with Authorization Bearer and -d",
    code: `curl -X PATCH "https://httpbin.org/patch" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer token_exemplo_123" \\
  -d '{"status": "ativo"}'`,
    expected: {
      method: "PATCH",
      url: "https://httpbin.org/patch",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token_exemplo_123"
      },
      bodySnippet: "ativo",
      language: "Shell · cURL"
    }
  },
  {
    index: 11,
    title: "fetch DELETE",
    code: `fetch('https://jsonplaceholder.typicode.com/posts/1', {
  method: 'DELETE'
})
.then(response => console.log('Status da exclusão:', response.status));`,
    expected: {
      method: "DELETE",
      url: "https://jsonplaceholder.typicode.com/posts/1",
      headers: {},
      body: "",
      language: "JavaScript · Fetch"
    }
  },
  {
    index: 12,
    title: "Python requests DELETE",
    code: `import requests

response = requests.delete("https://reqres.in/api/users/2")
print("Status Code (esperado 204):", response.status_code)`,
    expected: {
      method: "DELETE",
      url: "https://reqres.in/api/users/2",
      headers: {},
      body: "",
      language: "Python · Requests"
    }
  },
  {
    index: 13,
    title: "curl HEAD (-I)",
    code: `curl -I "https://httpbin.org/get"`,
    expected: {
      method: "HEAD",
      url: "https://httpbin.org/get",
      headers: {},
      body: "",
      language: "Shell · cURL"
    }
  },
  {
    index: 14,
    title: "Go net/http Head",
    code: `package main

import (
	"fmt"
	"net/http"
)

func main() {
	resp, err := http.Head("https://httpbin.org/get")
	if err != nil {
		panic(err)
	}
	defer resp.Body.Close()
	fmt.Println("Status:", resp.Status)
	fmt.Println("Content-Type:", resp.Header.Get("Content-Type"))
}`,
    expected: {
      method: "HEAD",
      url: "https://httpbin.org/get",
      headers: {},
      body: "",
      language: "Go · net/http"
    }
  },
  {
    index: 15,
    title: "curl OPTIONS (-X OPTIONS)",
    code: `curl -X OPTIONS "https://httpbin.org/get" -i`,
    expected: {
      method: "OPTIONS",
      url: "https://httpbin.org/get",
      headers: {},
      body: "",
      language: "Shell · cURL"
    }
  },
  {
    index: 16,
    title: "fetch OPTIONS",
    code: `fetch('https://httpbin.org/xml', {
  method: 'OPTIONS'
})
.then(response => {
  console.log('Allow Header:', response.headers.get('allow'));
});`,
    expected: {
      method: "OPTIONS",
      url: "https://httpbin.org/xml",
      headers: {},
      body: "",
      language: "JavaScript · Fetch"
    }
  },
  {
    index: 17,
    title: "Python requests GET 404",
    code: `import requests

response = requests.get("https://httpbin.org/status/404")
print("Status recebido:", response.status_code)`,
    expected: {
      method: "GET",
      url: "https://httpbin.org/status/404",
      headers: {},
      body: "",
      language: "Python · Requests"
    }
  },
  {
    index: 18,
    title: "fetch GET 500",
    code: `fetch('https://httpbin.org/status/500')
  .then(response => {
    console.log('Status recebido:', response.status);
    if (!response.status === 500) {
        throw new Error("Erro no servidor simulado com sucesso!");
    }
  })
  .catch(err => console.log(err));`,
    expected: {
      method: "GET",
      url: "https://httpbin.org/status/500",
      headers: {},
      body: "",
      language: "JavaScript · Fetch"
    }
  },
  {
    index: 19,
    title: "curl GET delay",
    code: `curl -X GET "https://httpbin.org/delay/2" \\
  -H "Accept: application/json"`,
    expected: {
      method: "GET",
      url: "https://httpbin.org/delay/2",
      headers: { Accept: "application/json" },
      body: "",
      language: "Shell · cURL"
    }
  },
  {
    index: 20,
    title: "Python requests GET gzip",
    code: `import requests

response = requests.get("https://httpbin.org/gzip")
print("Codificação:", response.headers.get("Content-Encoding"))
print("Dados:", response.json())`,
    expected: {
      method: "GET",
      url: "https://httpbin.org/gzip",
      headers: {},
      body: "",
      language: "Python · Requests"
    }
  }
];

for (const tc of testCases) {
  test(`Snippet ${tc.index}: ${tc.title}`, () => {
    const parsed = parseRequestCode(tc.code);
    assert.equal(parsed.request.method, tc.expected.method);
    assert.equal(parsed.request.url, tc.expected.url);
    assert.equal(parsed.language, tc.expected.language);

    const headersMap = Object.fromEntries(
      parsed.request.headerParams.map(h => [h.key, h.value])
    );
    for (const [key, val] of Object.entries(tc.expected.headers)) {
      assert.equal(headersMap[key], val);
    }

    if (tc.expected.body !== undefined) {
      assert.equal(parsed.request.reqBody, tc.expected.body);
    }
    if (tc.expected.bodySnippet) {
      assert.ok(
        parsed.request.reqBody.includes(tc.expected.bodySnippet),
        `Expected body to include "${tc.expected.bodySnippet}", got "${parsed.request.reqBody}"`
      );
    }
  });
}
