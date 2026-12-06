// Demo configurations. All names, addresses and hashes are invented.
const DEMO_SWITCH_CONFIGS = [
  {
    name: 'SITE-A-SW01.txt',
    text: `Building configuration...

Current configuration : 6231 bytes
!
! Last configuration change at 09:12:44 CET Tue Nov 4 2025 by localadmin
!
version 17.9
service timestamps debug datetime msec localtime show-timezone
service timestamps log datetime msec localtime show-timezone
service password-encryption
service call-home
platform punt-keepalive disable-kernel-core
!
hostname SITE-A-SW01
!
vrf definition Mgmt-vrf
 !
 address-family ipv4
 exit-address-family
!
logging buffered 64000 informational
enable secret 9 $9$Zp1Jm3Qw8xR2tL$kV7dN4bH0sY6cE9uA2wF5gT1jP8qL3zX0mC4vB7nK2s
!
aaa new-model
!
aaa group server tacacs+ OT-TACACS
 server name OT-TAC-01
!
aaa authentication login default group OT-TACACS local
aaa authorization exec default group OT-TACACS local
aaa accounting exec default start-stop group OT-TACACS
aaa local authentication attempts max-fail 5
!
aaa session-id common
clock timezone CET 1 0
!
ip domain name site-a.example
!
login on-success log
vtp mode transparent
!
username localadmin privilege 15 secret 9 $9$Qa4Lm8Nz2Kp6Rt$Wn3Xb7Vc1Zd5Fg9Hj2Kl4Mq8Ps6Tu0Yr3Ei7Oa1Sd5Gf
!
vlan 10
 name OPS-HMI
!
vlan 20
 name ENG-WS
!
vlan 30
 name PLC
!
vlan 99
 name PARKING
!
interface GigabitEthernet0/0
 vrf forwarding Mgmt-vrf
 ip address 10.10.250.11 255.255.255.0
 negotiation auto
!
interface GigabitEthernet1/0/1
 description HMI-01
 switchport access vlan 10
 switchport mode access
 spanning-tree portfast
!
interface GigabitEthernet1/0/2
 description HMI-02
 switchport access vlan 10
 switchport mode access
 spanning-tree portfast
!
interface GigabitEthernet1/0/3
 description EWS-01
 switchport access vlan 20
 switchport mode access
!
interface GigabitEthernet1/0/4
 description PLC-01
 switchport access vlan 30
 switchport mode access
!
interface GigabitEthernet1/0/5
 description PLC-02
 switchport access vlan 30
 switchport mode access
!
interface GigabitEthernet1/0/6
 description TEMP-LAPTOP
!
interface GigabitEthernet1/0/7
 switchport access vlan 99
 switchport mode access
 shutdown
!
interface GigabitEthernet1/0/8
 switchport access vlan 99
 switchport mode access
 shutdown
!
interface GigabitEthernet1/1/1
 description UPLINK-CORE
 switchport trunk allowed vlan 10,20,30
 switchport mode trunk
!
interface Vlan1
 no ip address
 shutdown
!
interface Vlan30
 ip address 10.10.30.2 255.255.255.0
!
no ip http server
ip http secure-server
ip ssh version 2
!
logging host 10.10.250.50 vrf Mgmt-vrf
snmp-server group OT-NMS v3 priv
snmp-server location Site A substation
!
tacacs server OT-TAC-01
 address ipv4 10.10.250.20
 key 7 0457155A0E1D1C5B4A4F
!
banner login ^C
Authorised access only. All activity is logged.
^C
!
line con 0
 exec-timeout 5 0
 stopbits 1
line aux 0
 no exec
line vty 0 4
 exec-timeout 10 0
 transport input ssh
line vty 5 15
 transport input ssh
!
ntp server vrf Mgmt-vrf 10.10.250.10
!
end
`
  },
  {
    name: 'SITE-A-SW02.txt',
    text: `Building configuration...

Current configuration : 3874 bytes
!
version 15.2
no service pad
service timestamps debug uptime
service timestamps log uptime
no service password-encryption
!
hostname SITE-A-SW02
!
boot-start-marker
boot-end-marker
!
enable password Plant0ps
!
username operator privilege 15 password 0 operator1
no aaa new-model
system mtu routing 1500
!
spanning-tree mode pvst
spanning-tree extend system-id
!
interface FastEthernet0
 no ip address
 shutdown
!
interface GigabitEthernet1/0/1
 description PLC-RACK-1
 switchport access vlan 10
 switchport mode access
!
interface GigabitEthernet1/0/2
 description PLC-RACK-2
 switchport access vlan 10
 switchport mode access
!
interface GigabitEthernet1/0/3
 description DRIVE-PANEL
!
interface GigabitEthernet1/0/4
 description CAMERA-NORTH
!
interface GigabitEthernet1/0/5
!
interface GigabitEthernet1/0/6
!
interface GigabitEthernet1/0/7
 shutdown
!
interface GigabitEthernet1/0/8
 shutdown
!
interface GigabitEthernet1/0/9
 description UPLINK-SW01
 switchport mode trunk
!
interface Vlan1
 ip address 10.10.1.12 255.255.255.0
!
ip default-gateway 10.10.1.1
ip http server
ip http secure-server
!
snmp-server community public RO
snmp-server community Plant0psRW RW
!
line con 0
 exec-timeout 0 0
line vty 0 4
 password 7 0822455D0A16
 login
 transport input telnet ssh
line vty 5 15
 password 7 0822455D0A16
 login
!
end
`
  },
  {
    name: 'SITE-B-SW01.txt',
    text: `! Command: show running-config
! device: SITE-B-SW01 (DCS-7050SX3-48YC8, EOS-4.28.3M)
!
! boot system flash:/EOS-4.28.3M.swi
!
no aaa root
!
username admin privilege 15 role network-admin nopassword
username otadmin privilege 15 role network-admin secret sha512 $6$v2Nq8LkP$Hc4Tz9Wm1Rb6Xe3Ys7Ua0Fd5Gj8Kp2Ln4Qr6St9Vw1Xy3Za5Bc7De9Fg1Hi3Jk5Lm7No9Pq1Rs3Tu5
!
transceiver qsfp default-mode 4x10G
!
service routing protocols model multi-agent
!
hostname SITE-B-SW01
ip name-server vrf MGMT 10.30.0.5
!
snmp-server community ot-monitor ro
!
spanning-tree mode mstp
!
aaa authentication policy lockout failure 5 duration 900
!
management security
   password minimum length 12
!
vrf instance MGMT
!
vlan 110
   name OPS-HMI
!
vlan 120
   name ENG-WS
!
vlan 130
   name SAFETY-PLC
!
interface Ethernet1
   description HMI-11
   switchport access vlan 110
!
interface Ethernet2
   description HMI-12
   switchport access vlan 110
!
interface Ethernet3
   description EWS-11
   switchport access vlan 120
!
interface Ethernet4
   description SIS-PLC-01
   switchport access vlan 130
!
interface Ethernet5
   shutdown
!
interface Ethernet6
   shutdown
!
interface Ethernet48
   description UPLINK-CORE
   switchport mode trunk
   switchport trunk allowed vlan 110,120,130
!
interface Management1
   vrf MGMT
   ip address 10.30.0.21/24
!
interface Vlan130
   ip address 10.30.130.2/24
!
ip routing
no ip routing vrf MGMT
!
ip route vrf MGMT 0.0.0.0/0 10.30.0.1
!
ntp server vrf MGMT 10.30.0.10
!
logging vrf MGMT host 10.30.0.50
!
banner login
Authorised access only. All activity is logged.
EOF
!
management api http-commands
   protocol https
   no shutdown
   !
   vrf MGMT
      no shutdown
!
management console
   idle-timeout 10
!
management ssh
   idle-timeout 15
   vrf MGMT
      no shutdown
!
end
`
  },
  {
    name: 'SITE-B-SW02.set',
    text: `set version 21.4R3-S5.4
set groups OT-BASE system ntp server 10.30.0.10
set groups OT-BASE system syslog host 10.30.0.50 any notice
set apply-groups OT-BASE
set system host-name SITE-B-SW02
set system time-zone UTC
set system root-authentication encrypted-password "$6$Rk2v9Q$Tg7Lw4Np1Zx8Cb5Vm2Qa6Sd9Fh3Jk7Lp0Oi4Uy8Tr2Ew6Qa1Zs5Xd9Cf3Vg7Bh1Nj5Mk9"
set system login class OT-ADMIN idle-timeout 10
set system login class OT-ADMIN permissions all
set system login user otadmin uid 2001
set system login user otadmin class OT-ADMIN
set system login user otadmin authentication encrypted-password "$6$Lm8n2B$Pq4Wr7Ty1Ui5Op9As3Df6Gh0Jk2Lz8Xc5Vb1Nm4Qw7Er9Ty3Ui6Op0As2Df5Gh8Jk1Lz4"
set system login user netops uid 2002
set system login user netops class super-user
set system login user netops authentication encrypted-password "$6$Wq5e1R$Ty8Ui2Op6As0Df4Gh7Jk1Lz5Xc9Vb3Nm6Qw0Er4Ty7Ui1Op5As8Df2Gh6Jk9Lz3Xc7Vb0"
set system login message "Authorised access only. All activity is logged."
set system services ssh root-login deny
set system services ssh protocol-version v2
set system services telnet
deactivate system services telnet
set system services web-management https system-generated-certificate
set system syslog file messages any notice
set snmp community public authorization read-only
set interfaces ge-0/0/0 unit 0 family ethernet-switching interface-mode access
set interfaces ge-0/0/0 unit 0 family ethernet-switching vlan members OPS-HMI
set interfaces ge-0/0/1 unit 0 family ethernet-switching interface-mode access
set interfaces ge-0/0/1 unit 0 family ethernet-switching vlan members ENG-WS
set interfaces irb unit 110 family inet address 10.30.110.3/24
set vlans ENG-WS vlan-id 120
set vlans OPS-HMI vlan-id 110
set vlans OPS-HMI l3-interface irb.110
`
  }
];
