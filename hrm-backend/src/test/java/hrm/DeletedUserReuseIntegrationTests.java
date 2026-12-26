package hrm;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import hrm.model.Staff;
import hrm.model.User;
import hrm.repository.StaffRepository;
import hrm.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** A deleted account must not keep its username or staff link (both are UNIQUE in tbl_user). */
@HrmIntegrationTest
class DeletedUserReuseIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired StaffRepository staffs;
    @Autowired EntityManager entityManager;
    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void deletedAccountReleasesUsernameAndStaffForANewAccount() throws Exception {
        Staff staff = staff();
        String username = "reuse-" + UUID.randomUUID().toString().substring(0, 8);
        UUID firstId = create(username, staff.getId());

        admin(delete("/api/users/" + firstId), 200);
        flushAndClear();

        UUID secondId = create(username, staff.getId());
        flushAndClear();

        assertNotEquals(firstId, secondId);
        User deleted = users.findById(firstId).orElseThrow();
        assertTrue(Boolean.TRUE.equals(deleted.getIsDeleted()));
        assertNotEquals(username, deleted.getUsername());
        assertNull(deleted.getStaff());
        User fresh = users.findByUsername(username).orElseThrow();
        assertEquals(secondId, fresh.getId());
        assertEquals(staff.getId(), fresh.getStaff().getId());
    }

    @Test
    void accountDeletedBeforeTheFixIsReleasedWhenItsUsernameAndStaffAreReused() throws Exception {
        Staff staff = staff();
        String username = "legacy-" + UUID.randomUUID().toString().substring(0, 8);
        // Old soft delete: flag only, username and staff still held
        User legacy = new User();
        legacy.setUsername(username);
        legacy.setPassword("unused-isolated-test-hash");
        legacy.setStaff(staff);
        legacy.setIsDeleted(true);
        legacy = users.saveAndFlush(legacy);
        flushAndClear();

        UUID newId = create(username, staff.getId());
        flushAndClear();

        assertNotEquals(legacy.getId(), newId);
        assertNull(users.findById(legacy.getId()).orElseThrow().getStaff());
        assertEquals(newId, users.findByUsername(username).orElseThrow().getId());
    }

    @Test
    void activeAccountStillBlocksDuplicateUsernameAndStaff() throws Exception {
        Staff staff = staff();
        String username = "active-" + UUID.randomUUID().toString().substring(0, 8);
        create(username, staff.getId());
        admin(json(post("/api/users"), body(username + "-other", staff.getId())), 400);
        admin(json(post("/api/users"), body(username, null)), 400);
    }

    private UUID create(String username, UUID staffId) throws Exception {
        JsonNode created = admin(json(post("/api/users"), body(username, staffId)), 200);
        return UUID.fromString(created.path("data").path("id").asText());
    }

    private Map<String, Object> body(String username, UUID staffId) {
        Map<String, Object> body = new java.util.HashMap<>();
        body.put("username", username);
        body.put("password", "IsolatedTestPassword123!");
        body.put("active", true);
        body.put("roles", List.of());
        body.put("staffId", staffId);
        return body;
    }

    private Staff staff() {
        Staff staff = new Staff();
        staff.setDisplayName("Reuse Test " + UUID.randomUUID());
        staff.setStaffCode("RT" + UUID.randomUUID().toString().substring(0, 8));
        return staffs.saveAndFlush(staff);
    }

    private JsonNode admin(MockHttpServletRequestBuilder request, int expected) throws Exception {
        byte[] response = mvc.perform(request.with(user("admin").authorities(() -> "ROLE_ADMIN")))
                .andExpect(status().is(expected)).andReturn().getResponse().getContentAsByteArray();
        return mapper.readTree(response);
    }

    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, Object body) throws Exception {
        return request.contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsBytes(body));
    }

    private void flushAndClear() { entityManager.flush(); entityManager.clear(); }
}
