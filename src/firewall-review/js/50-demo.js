// Demo configurations. All names and addresses are invented.
const DEMO_FIREWALL_CONFIGS = [
  {
    name: 'SITE-A-FW01.conf',
    text: `#config-version=FGT101F-7.2.8-FW-build1639-240313:opmode=0:vdom=1:user=admin
#conf_file_ver=1
#buildno=1639
#global_vdom=1
config vdom
edit root
next
end
config global
config system global
    set admin-https-redirect enable
    set admin-https-ssl-versions tlsv1-2 tlsv1-3
    set admin-sport 443
    set admintimeout 5
    set hostname "SITE-A-FW01"
    set language english
    set strong-crypto enable
    set timezone 51
end
config system admin
    edit "breakglass"
        set accprofile "super_admin"
        set vdom "root"
        set trusthost1 10.10.50.0 255.255.255.0
        set trusthost2 0.0.0.0 0.0.0.0
        set trusthost3 0.0.0.0 0.0.0.0
        set password ENC SH2EXAMPLEONLYNOTAREALHASH
    next
    edit "ot-admins"
        set remote-auth enable
        set accprofile "super_admin"
        set vdom "root"
        set wildcard enable
        set remote-group "OT-Admins"
        set trusthost1 10.10.50.0 255.255.255.0
        set trusthost2 0.0.0.0 0.0.0.0
    next
end
config system interface
    edit "mgmt"
        set vdom "root"
        set ip 10.10.50.1 255.255.255.0
        set allowaccess ping https ssh
        set src-check enable
    next
    edit "port2"
        set vdom "root"
        set ip 10.20.1.1 255.255.255.0
        set allowaccess ping
        set src-check enable
        set alias "L2-Supervisory"
    next
    edit "port3"
        set vdom "root"
        set ip 10.30.1.1 255.255.255.0
        set src-check enable
        set alias "L3-Operations"
    next
end
config system snmp user
    edit "nms-v3"
        set notify-hosts 10.10.50.20
        set security-level auth-priv
        set auth-proto sha256
        set priv-proto aes256
    next
end
config log syslogd setting
    set status enable
    set server "10.10.50.30"
    set mode reliable
end
config log setting
    set fwpolicy-implicit-log enable
end
end
config vdom
edit root
config user tacacs+
    edit "TACACS-OT"
        set server "10.10.50.40"
    next
end
config firewall address
    edit "all"
    next
    edit "OT-HIST-01"
        set subnet 10.20.1.10 255.255.255.255
    next
    edit "OPS-HIST-MIRROR"
        set subnet 10.30.1.15 255.255.255.255
    next
    edit "ENG-WS-01"
        set subnet 10.30.1.40 255.255.255.255
    next
    edit "L2-CONTROLLERS"
        set subnet 10.20.1.64 255.255.255.224
    next
    edit "NTP-SRV"
        set subnet 10.30.1.5 255.255.255.255
    next
end
config firewall service custom
    edit "ALL"
        set category "General"
        set protocol IP
    next
    edit "HTTPS"
        set tcp-portrange 443
    next
    edit "NTP"
        set tcp-portrange 123
        set udp-portrange 123
    next
    edit "OPC-UA"
        set tcp-portrange 4840
    next
    edit "MODBUS-TCP"
        set tcp-portrange 502
    next
end
config firewall policy
    edit 10
        set comments "hits=5122"
        set name "Historian-replication"
        set srcintf "port2"
        set dstintf "port3"
        set action accept
        set srcaddr "OT-HIST-01"
        set dstaddr "OPS-HIST-MIRROR"
        set schedule "always"
        set service "OPC-UA"
        set logtraffic all
    next
    edit 20
        set comments "hits=0"
        set name "Engineering-to-controllers"
        set srcintf "port3"
        set dstintf "port2"
        set action accept
        set srcaddr "ENG-WS-01"
        set dstaddr "L2-CONTROLLERS"
        set schedule "always"
        set service "MODBUS-TCP"
        set logtraffic all
    next
    edit 30
        set comments "hits=8840"
        set name "Time-sync"
        set srcintf "port2"
        set dstintf "port3"
        set action accept
        set srcaddr "OT-HIST-01"
        set dstaddr "NTP-SRV"
        set schedule "always"
        set service "NTP"
        set logtraffic all
    next
    edit 99
        set comments "hits=312"
        set name "Deny-and-log"
        set srcintf "any"
        set dstintf "any"
        set action deny
        set srcaddr "all"
        set dstaddr "all"
        set schedule "always"
        set service "ALL"
        set logtraffic all
    next
end
end

`,
  },
  {
    name: 'SITE-B-FW02.conf',
    text: `#config-version=FGT60F-7.0.12-FW-build0523-230606:opmode=0:vdom=0:user=admin
#conf_file_ver=1
#buildno=0523
#global_vdom=1
config system global
    set admin-https-redirect disable
    set admin-https-ssl-versions tlsv1-1 tlsv1-2
    set admin-sport 443
    set admintimeout 480
    set hostname "SITE-B-FW02"
    set language english
    set strong-crypto disable
    set timezone 51
end
config system admin
    edit "admin"
        set accprofile "super_admin"
        set vdom "root"
        set password ENC SH2EXAMPLEONLYNOTAREALHASH
    next
    edit "vendor-support"
        set accprofile "super_admin"
        set vdom "root"
        set trusthost1 0.0.0.0 0.0.0.0
        set password ENC SH2EXAMPLEONLYNOTAREALHASH
    next
end
config system interface
    edit "wan1"
        set vdom "root"
        set ip 203.0.113.10 255.255.255.248
        set allowaccess ping https ssh http
    next
    edit "internal"
        set vdom "root"
        set ip 10.40.1.1 255.255.255.0
        set allowaccess ping https ssh http telnet snmp
        set src-check disable
    next
end
config system snmp community
    edit 1
        set name "public"
        config hosts
            edit 1
                set ip 10.40.1.100 255.255.255.255
            next
        end
    next
end
config log syslogd setting
    set status disable
end
config log setting
    set fwpolicy-implicit-log disable
end
config firewall address
    edit "all"
    next
    edit "OT-LAN"
        set subnet 10.40.0.0 255.255.0.0
    next
    edit "SCADA-SRV"
        set subnet 10.40.1.20 255.255.255.255
    next
    edit "RTU-NET"
        set subnet 10.40.8.0 255.255.255.0
    next
end
config firewall addrgrp
    edit "REMOTE-VENDORS"
        set member "all"
    next
end
config firewall service custom
    edit "ALL"
        set protocol IP
    next
    edit "RDP"
        set tcp-portrange 3389
    next
    edit "DNP3"
        set tcp-portrange 20000
    next
    edit "DCOM-HIGH"
        set tcp-portrange 1024-65535
    next
end
config firewall policy
    edit 1
        set name "temp-internet"
        set srcintf "internal"
        set dstintf "wan1"
        set action accept
        set srcaddr "all"
        set dstaddr "all"
        set schedule "always"
        set service "ALL"
        set logtraffic disable
        set nat enable
    next
    edit 2
        set name "Vendor-RDP"
        set srcintf "wan1"
        set dstintf "internal"
        set action accept
        set srcaddr "REMOTE-VENDORS"
        set dstaddr "SCADA-SRV"
        set schedule "always"
        set service "RDP"
        set logtraffic utm
    next
    edit 3
        set name "OPC-classic"
        set srcintf "internal"
        set dstintf "internal"
        set action accept
        set srcaddr "OT-LAN"
        set dstaddr "SCADA-SRV"
        set schedule "always"
        set service "DCOM-HIGH"
        set logtraffic all
    next
    edit 4
        set name "old-test"
        set status disable
        set srcintf "any"
        set dstintf "any"
        set action accept
        set srcaddr "all"
        set dstaddr "all"
        set schedule "always"
        set service "ALL"
    next
    edit 5
        set name "SCADA-to-RTU"
        set srcintf "internal"
        set dstintf "internal"
        set action accept
        set srcaddr "SCADA-SRV"
        set dstaddr "RTU-NET"
        set schedule "always"
        set service "DNP3"
        set logtraffic all
    next
end
`,
  },
  {
    name: 'SITE-C-PA01.xml',
    text: `<?xml version="1.0"?>
<config version="11.1.0" urldb="paloaltonetworks">
  <mgt-config>
    <users>
      <entry name="admin">
        <phash>EXAMPLEONLYNOTAREALHASH</phash>
        <permissions><role-based><superuser>yes</superuser></role-based></permissions>
      </entry>
    </users>
  </mgt-config>
  <shared>
    <log-settings>
      <syslog>
        <entry name="OT-SIEM">
          <server>
            <entry name="siem-1">
              <server>10.70.99.30</server>
              <transport>UDP</transport>
              <port>514</port>
              <format>BSD</format>
              <facility>LOG_USER</facility>
            </entry>
          </server>
        </entry>
      </syslog>
    </log-settings>
    <server-profile>
      <radius>
        <entry name="RADIUS-OT">
          <server>
            <entry name="nps-1">
              <ip-address>10.70.99.40</ip-address>
              <secret>EXAMPLEONLY</secret>
              <port>1812</port>
            </entry>
          </server>
        </entry>
      </radius>
    </server-profile>
    <authentication-profile>
      <entry name="ADMIN-RADIUS">
        <method><radius><server-profile>RADIUS-OT</server-profile></radius></method>
      </entry>
    </authentication-profile>
    <ssl-tls-service-profile>
      <entry name="MGMT-TLS">
        <protocol-settings><min-version>tls1-2</min-version></protocol-settings>
      </entry>
    </ssl-tls-service-profile>
  </shared>
  <devices>
    <entry name="localhost.localdomain">
      <deviceconfig>
        <system>
          <hostname>SITE-C-PA01</hostname>
          <authentication-profile>ADMIN-RADIUS</authentication-profile>
          <permitted-ip>
            <entry name="10.70.99.0/24"/>
          </permitted-ip>
        </system>
        <setting>
          <management>
            <idle-timeout>60</idle-timeout>
          </management>
        </setting>
      </deviceconfig>
      <network>
        <profiles>
          <interface-management-profile>
            <entry name="MGMT-PERMISSIVE">
              <https>yes</https>
              <http>yes</http>
              <ping>yes</ping>
            </entry>
          </interface-management-profile>
          <zone-protection-profile>
            <entry name="ZP-OT">
              <discard-ip-spoof>yes</discard-ip-spoof>
            </entry>
          </zone-protection-profile>
        </profiles>
      </network>
      <vsys>
        <entry name="vsys1">
          <zone>
            <entry name="OT-L2"><network><layer3><member>ethernet1/2</member></layer3><zone-protection-profile>ZP-OT</zone-protection-profile></network></entry>
            <entry name="OT-L3"><network><layer3><member>ethernet1/3</member></layer3><zone-protection-profile>ZP-OT</zone-protection-profile></network></entry>
          </zone>
          <address>
            <entry name="HIST-01"><ip-netmask>10.70.20.10</ip-netmask></entry>
            <entry name="OPS-HIST-MIRROR"><ip-netmask>10.70.30.15</ip-netmask></entry>
            <entry name="ENG-NET"><ip-netmask>10.70.30.0/24</ip-netmask></entry>
          </address>
          <rulebase>
            <security>
              <rules>
                <entry name="Historian-to-Operations">
                  <from><member>OT-L2</member></from>
                  <to><member>OT-L3</member></to>
                  <source><member>HIST-01</member></source>
                  <destination><member>OPS-HIST-MIRROR</member></destination>
                  <source-user><member>any</member></source-user>
                  <category><member>any</member></category>
                  <application><member>opc-ua</member></application>
                  <service><member>application-default</member></service>
                  <action>allow</action>
                  <log-end>yes</log-end>
                </entry>
                <entry name="Engineering-to-L2">
                  <from><member>OT-L3</member></from>
                  <to><member>OT-L2</member></to>
                  <source><member>ENG-NET</member></source>
                  <destination><member>any</member></destination>
                  <source-user><member>any</member></source-user>
                  <category><member>any</member></category>
                  <application><member>any</member></application>
                  <service><member>any</member></service>
                  <action>allow</action>
                </entry>
                <entry name="Legacy-test">
                  <from><member>any</member></from>
                  <to><member>any</member></to>
                  <source><member>any</member></source>
                  <destination><member>any</member></destination>
                  <application><member>any</member></application>
                  <service><member>any</member></service>
                  <action>allow</action>
                  <disabled>yes</disabled>
                </entry>
                <entry name="Deny-and-log">
                  <from><member>any</member></from>
                  <to><member>any</member></to>
                  <source><member>any</member></source>
                  <destination><member>any</member></destination>
                  <application><member>any</member></application>
                  <service><member>any</member></service>
                  <action>deny</action>
                  <log-end>yes</log-end>
                </entry>
              </rules>
            </security>
          </rulebase>
        </entry>
      </vsys>
    </entry>
  </devices>
</config>
`,
  },
];
